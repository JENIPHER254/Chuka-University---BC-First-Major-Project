import express, { Router } from 'express';
import cors from 'cors';
import { buildCorsOptions } from './config/cors.config.js';
import { createBcClient } from './integrations/business-central/bc.client.js';
import { createAcademicResource } from './integrations/business-central/resources/academic.resource.js';
import { createProgrammesResource } from './integrations/business-central/resources/programmes.resource.js';
import { createApplicationsResource } from './integrations/business-central/resources/applications.resource.js';
import { createStudentsResource } from './integrations/business-central/resources/students.resource.js';
import { createFinanceResource } from './integrations/business-central/resources/finance.resource.js';
import { createUserStore } from './integrations/auth/users.store.js';
import { createAuthService } from './modules/auth/auth.service.js';
import { requestId } from './middleware/requestId.js';
import { createRequestLogger } from './middleware/requestLogger.js';
import { createAuthenticate } from './middleware/authenticate.js';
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
import { createDocsRouter } from './docs/openapi.js';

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
 * @param {object} [options.userStore] Pre-built identity store (tests)
 * @param {object} [options.authService] Pre-built auth service (tests that target
 *   business behaviour rather than authentication)
 */
export function createApp({ config, logger, bcClient, userStore, authService: injectedAuthService }) {
  const app = express();

  // One client per process: it holds the transport (fetch/basic or NTLM) and the
  // URL builder. It is constructed even when BC is unconfigured — calls then fail
  // with a clear 503 BC_NOT_CONFIGURED instead of the app refusing to boot.
  const bc = bcClient ?? createBcClient({ bc: config.bc, logger });

  const authService =
    injectedAuthService ??
    createAuthService({
      authConfig: config.auth,
      userStore: userStore ?? createUserStore({ usersFile: config.auth.usersFile, logger }),
      logger,
    });

  // Resources are created once and shared: they are stateless wrappers over one
  // entity set each, and constructing them per request would add nothing.
  const resources = {
    academic: createAcademicResource({ bc }),
    programmes: createProgrammesResource({ bc }),
    applications: createApplicationsResource({ bc }),
    students: createStudentsResource({ bc }),
    finance: createFinanceResource({ bc }),
  };

  app.disable('x-powered-by');

  // Logging is mounted first so CORS preflights and body-parser failures are
  // logged too, not just requests that reach a router.
  app.use(requestId);
  app.use(createRequestLogger({ logger }));
  app.use(cors(buildCorsOptions(config.corsOrigins)));
  app.use(express.json({ limit: '100kb' }));

  // Public: liveness and documentation.
  app.use('/health', createHealthRouter({ config }));
  app.use('/docs', createDocsRouter({ config }));

  // Public: login (and /me, which guards itself).
  app.use(`${API_PREFIX}/auth`, createAuthRouter({ authService }));

  // Everything below requires a valid token. Individual routes add role gates.
  const api = Router();
  api.use(createAuthenticate({ authService }));

  api.use('/programmes', createProgrammesRouter({ bc }));
  api.use('/academic-years', createAcademicYearsRouter({ academic: resources.academic }));
  api.use('/semesters', createSemestersRouter({ academic: resources.academic }));
  api.use('/units', createUnitsRouter({ academic: resources.academic }));
  api.use('/applications', createApplicationsRouter({ applications: resources.applications }));
  api.use('/applications', createApplicationActionsRouter({ bc }));
  api.use('/students', createStudentsRouter({ students: resources.students }));
  api.use('/charges', createChargesRouter({ finance: resources.finance }));
  api.use('/registrations', createRegistrationRouter({ bc }));
  api.use('/finance', createBillingRouter({ bc }));
  api.use('/invoice-links', createInvoiceLinksRouter({ finance: resources.finance }));

  app.use(API_PREFIX, api);

  app.use(notFound);
  app.use(createErrorHandler({ logger }));

  return app;
}
