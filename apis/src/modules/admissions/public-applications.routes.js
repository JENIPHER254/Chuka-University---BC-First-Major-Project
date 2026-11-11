import { Router } from 'express';
import { validateRequest } from '../../middleware/validateRequest.js';
import { TooManyRequestsError } from '../../shared/errors/app-error.js';
import { createRateLimiter } from '../../shared/utils/rate-limiter.js';
import { createPublicApplicationsController } from './public-applications.controller.js';
import { createPublicApplicationsService } from './public-applications.service.js';
import { publicApplicationBodySchema } from './public-applications.validation.js';

/**
 * Public registration routes. Mounted at /api/v1/public, before the global
 * authentication guard.
 *
 * They exist because the registration page is used by people who do not have an
 * account. Everything else about admissions stays authenticated:
 *  - reads are limited to the open programme catalogue and academic years — the data
 *    an applicant needs to choose a programme, and nothing personal;
 *  - the only write is "create my application", and it cannot set status, fee status
 *    or an admission decision.
 *
 * The POST is rate limited per caller: the endpoint writes to Business Central and
 * creates an account, so it must not be a free spam surface.
 *
 * @param {object} options
 * @param {object} options.bc
 * @param {object} options.applications
 * @param {object} options.programmes
 * @param {object} options.academic
 * @param {object} options.userRepository
 * @param {object} options.passwordService
 * @param {object} options.logger
 */
export function createPublicApplicationsRouter({
  bc,
  applications,
  programmes,
  academic,
  userRepository,
  passwordService,
  logger,
  maxPerHour = 10,
}) {
  const router = Router();
  const controller = createPublicApplicationsController({
    service: createPublicApplicationsService({
      bc,
      applications,
      programmes,
      academic,
      userRepository,
      passwordService,
      logger,
    }),
  });
  const limiter = createRateLimiter({ max: maxPerHour, windowMs: 60 * 60 * 1000 });

  function limitApplicationSubmissions(req, res, next) {
    if (limiter.allow(String(req.ip ?? 'unknown'))) return next();

    return next(
      new TooManyRequestsError(
        'Too many registration attempts from this device. Try again later or contact the admissions office.',
      ),
    );
  }

  router.get('/programmes', controller.programmes);
  router.get('/academic-years', controller.academicYears);
  router.post(
    '/applications',
    limitApplicationSubmissions,
    validateRequest({ body: publicApplicationBodySchema }),
    controller.apply,
  );

  return router;
}
