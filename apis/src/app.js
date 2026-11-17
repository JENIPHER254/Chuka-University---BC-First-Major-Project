import express, { Router } from 'express';
import cors from 'cors';
import { buildCorsOptions } from './config/cors.config.js';
import { createBcClient } from './integrations/business-central/bc.client.js';
import { createAcademicResource } from './integrations/business-central/resources/academic.resource.js';
import { createProgrammesResource } from './integrations/business-central/resources/programmes.resource.js';
import { createApplicationsResource } from './integrations/business-central/resources/applications.resource.js';
import { createStudentsResource } from './integrations/business-central/resources/students.resource.js';
import { createFinanceResource } from './integrations/business-central/resources/finance.resource.js';
import { createPortalUsersResource } from './integrations/business-central/resources/portal-users.resource.js';
import { createCustomersResource } from './integrations/business-central/resources/customers.resource.js';
import { createPortalUserRepository } from './integrations/auth/portal-users.repository.js';
import { createAuthService } from './modules/auth/auth.service.js';
import { createPasswordService } from './modules/auth/password.service.js';
import { createRateLimiter } from './shared/utils/rate-limiter.js';
import { createUsersRouter } from './modules/users/users.routes.js';
import { createPublicApplicationsRouter } from './modules/admissions/public-applications.routes.js';
import { requestId } from './middleware/requestId.js';
import { createRequestLogger } from './middleware/requestLogger.js';
import { createAuthenticate } from './middleware/authenticate.js';
import { requirePasswordChangeCompleted } from './middleware/requirePasswordChange.js';
import { notFound } from './middleware/notFound.js';
import { createErrorHandler } from './middleware/errorHandler.js';
import { createHealthRouter } from './modules/health/health.routes.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createProgrammesRouter } from './modules/academic/programmes/programmes.routes.js';
import { createAcademicYearsRouter } from './modules/academic/academic-years/academic-years.routes.js';
import { createSemestersRouter } from './modules/academic/semesters/semesters.routes.js';
import { createUnitsRouter } from './modules/academic/units/units.routes.js';
import { createApplicationsRouter } from './modules/admissions/applications.routes.js';
import { createApplicationActionsRouter } from './modules/admissions/application-actions.routes.js';
import { createStudentsRouter } from './modules/students/students.routes.js';
import { createChargesRouter } from './modules/charges/charges.routes.js';
import { createRegistrationRouter } from './modules/registration/registration.routes.js';
import { createBillingRouter } from './modules/finance/billing.routes.js';
import { createInvoiceLinksRouter } from './modules/finance/invoice-links/invoice-links.routes.js';
import { createCashReceiptJournalsRouter } from './modules/finance/cash-receipt-journals/cash-receipt-journals.routes.js';
import { createDashboardRouter } from './modules/dashboard/dashboard.routes.js';
import { createRegistrationResource } from './integrations/business-central/resources/registration.resource.js';
import { createPortalRouter } from './modules/portal/portal.routes.js';
import { createDocsRouter } from './docs/openapi.js';
import { createAdmissionMailer } from './modules/admissions/admission-mailer.js';
import { createPasswordResetMailer } from './modules/auth/password-reset-mailer.js';

/** All business endpoints live under this prefix; /health and /docs sit outside it. */
export const API_PREFIX = '/api/v1';

/**
 * Builds the Express app without listening on a port.
 *
 * Keeping app creation and process start separate is what makes the integration
 * tests able to bind an ephemeral port and hit real routes through HTTP.
 *
 * @param {object} options
 * @param {object} options.config Frozen config from config/env.js
 * @param {object} options.logger Logger from shared/utils/logger.js
 * @param {object} [options.bcClient] Pre-built BC client (tests inject one with a fake fetch)
 * @param {object} [options.userRepository] Pre-built portal-account repository (tests)
 * @param {object} [options.authService] Pre-built auth service (tests that target
 *   business behaviour rather than authentication)
 * @param {object} [options.passwordService] Pre-built password service (tests)
 */
export function createApp({
  config,
  logger,
  bcClient,
  userRepository: injectedUserRepository,
  authService: injectedAuthService,
  passwordService: injectedPasswordService,
  passwordResetMailer: injectedPasswordResetMailer,
}) {
  const app = express();

  // One client per process: it holds the transport (fetch/basic or NTLM) and the
  // URL builder. It is constructed even when BC is unconfigured — calls then fail
  // with a clear 503 BC_NOT_CONFIGURED instead of the app refusing to boot.
  const bc = bcClient ?? createBcClient({ bc: config.bc, logger });

  // Portal accounts are Business Central records. The repository is the only
  // account source: no JSON file, no in-memory seed, no fallback.
  const portalService = config.bc.portalService;
  const userRepository =
    injectedUserRepository ??
    createPortalUserRepository({
      resource: createPortalUsersResource({ bc, portalService }),
      logger,
    });

  const authService =
    injectedAuthService ??
    createAuthService({ authConfig: config.auth, userRepository, logger });

  const passwordResetMailer =
    injectedPasswordResetMailer ??
    createPasswordResetMailer({
      mail: config.mail,
      portalUrl: config.studentPortalUrl,
      logger,
    });

  const passwordService =
    injectedPasswordService ??
    createPasswordService({
      userRepository,
      authService,
      authConfig: config.auth,
      passwordResetMailer,
      logger,
      requestRateLimiter: createRateLimiter({
        max: config.auth.resetMaxPerHour,
        windowMs: 60 * 60 * 1000,
      }),
      completionRateLimiter: createRateLimiter({
        max: config.auth.resetMaxPerHour,
        windowMs: 60 * 60 * 1000,
      }),
    });

  // Resources are created once and shared: they are stateless wrappers over one
  // entity set each, and constructing them per request would add nothing.
  const resources = {
    academic: createAcademicResource({ bc }),
    programmes: createProgrammesResource({ bc }),
    applications: createApplicationsResource({ bc }),
    students: createStudentsResource({ bc }),
    finance: createFinanceResource({ bc }),
    registration: createRegistrationResource({ bc }),
  };

  app.disable('x-powered-by');
  // Only honour X-Forwarded-For when a proxy is explicitly declared: otherwise a
  // caller could choose its own req.ip and dodge the per-caller rate limits.
  if (config.trustProxy > 0) app.set('trust proxy', config.trustProxy);

  // Logging is mounted first so CORS preflights and body-parser failures are
  // logged too, not just requests that reach a router.
  app.use(requestId);
  app.use(createRequestLogger({ logger }));
  app.use(cors(buildCorsOptions(config.corsOrigins)));
  app.use(express.json({ limit: '100kb' }));

  // Public: liveness and documentation.
  app.use('/health', createHealthRouter({ config }));
  app.use('/docs', createDocsRouter({ config }));

  // Public: login and password change; /me, /logout and /password/change guard
  // themselves on that router.
  app.use(`${API_PREFIX}/auth`, createAuthRouter({ authService, passwordService }));

  // Public: the registration page. Only the open programme catalogue, academic
  // years and one rate-limited application create; nothing personal is readable.
  app.use(
    `${API_PREFIX}/public`,
    createPublicApplicationsRouter({
      bc,
      applications: resources.applications,
      programmes: resources.programmes,
      academic: resources.academic,
      userRepository,
      passwordService,
      logger,
    }),
  );

  // Everything below requires a valid token. Individual routes add role gates.
  const api = Router();
  api.use(createAuthenticate({ authService }));
  // A first-time account is restricted to changing its temporary password; every
  // route below is unreachable until it does.
  api.use(requirePasswordChangeCompleted);

  api.use('/programmes', createProgrammesRouter({ bc }));
  api.use('/academic-years', createAcademicYearsRouter({ academic: resources.academic }));
  api.use('/semesters', createSemestersRouter({ academic: resources.academic }));
  api.use('/units', createUnitsRouter({ academic: resources.academic }));
  // Student self-service: the applicant's own application, admission, fees and
  // registrations, scoped by the signed-in account's email.
  api.use(
    '/portal',
    createPortalRouter({
      applications: resources.applications,
      students: resources.students,
      programmes: resources.programmes,
      finance: resources.finance,
      registration: resources.registration,
      logger,
    }),
  );
  api.use('/applications', createApplicationsRouter({ applications: resources.applications }));
  api.use('/applications', createApplicationActionsRouter({
    bc,
    portalUsers: userRepository,
    admissionMailer: createAdmissionMailer({
      mail: config.mail,
      portalUrl: config.portalLoginUrl,
      logger,
    }),
  }));
  api.use(
    '/students',
    createStudentsRouter({
      students: resources.students,
      customers: createCustomersResource({ bc }),
      userRepository,
      logger,
    }),
  );
  api.use('/charges', createChargesRouter({ finance: resources.finance }));
  api.use('/registrations', createRegistrationRouter({ bc }));
  api.use('/finance', createBillingRouter({ bc }));
  api.use('/invoice-links', createInvoiceLinksRouter({ finance: resources.finance }));
  api.use('/cash-receipt-journals', createCashReceiptJournalsRouter({ finance: resources.finance }));
  api.use('/users', createUsersRouter({ userRepository, logger }));
  // Counts derived from the read-only AL API pages; no writes, no new AL object.
  api.use(
    '/dashboard',
    createDashboardRouter({ applications: resources.applications, students: resources.students }),
  );

  app.use(API_PREFIX, api);

  app.use(notFound);
  app.use(createErrorHandler({ logger }));

  return app;
}
