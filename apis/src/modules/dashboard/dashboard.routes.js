import { Router } from 'express';
import { validateRequest } from '../../middleware/validateRequest.js';
import { authorize } from '../../middleware/authorize.js';
import { UNIVERSITY_READ_ROLES } from '../../shared/constants/roles.js';
import { createDashboardService } from './dashboard.service.js';
import { createDashboardController } from './dashboard.controller.js';
import { dashboardSummaryQuerySchema } from './dashboard.validation.js';

/**
 * Dashboard routes.
 *
 * One GET, no writes: counts are derived from the read-only AL API pages. Only
 * staff roles may call it — the numbers describe applicant volume, which is
 * university data even without names attached.
 *
 * @param {object} options
 * @param {object} options.applications Applications resource (AL API page 50187)
 * @param {object} options.students Students resource (AL API page 50188)
 */
export function createDashboardRouter({ applications, students }) {
  const router = Router();
  const controller = createDashboardController({
    service: createDashboardService({
      applicationsResource: applications,
      studentsResource: students,
    }),
  });

  router.get(
    '/summary',
    authorize(...UNIVERSITY_READ_ROLES),
    validateRequest({ query: dashboardSummaryQuerySchema }),
    controller.summary,
  );

  return router;
}
