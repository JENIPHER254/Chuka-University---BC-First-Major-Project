import { Router } from 'express';
import { validateRequest } from '../../middleware/validateRequest.js';
import { authorize } from '../../middleware/authorize.js';
import { ROLES } from '../../shared/constants/roles.js';
import { createApplicationsController } from './applications.controller.js';
import { createApplicationsService } from './applications.service.js';
import { applicationNoParamSchema, listApplicationsQuerySchema } from './applications.validation.js';

/**
 * Read routes for applications.
 *
 * Write routes (submit, HOD/Dean approve-reject) arrive in Phase 6 as
 * `POST …/actions/*` calling codeunit 50193 — they must never be modelled as
 * PATCHes on this read-only API page. Authorization for both lands in Phase 7;
 * until then this endpoint returns personal data and must not be reachable from
 * outside the development machine.
 */
export function createApplicationsRouter({ applications }) {
  const router = Router();
  const controller = createApplicationsController({
    service: createApplicationsService({ resource: applications }),
  });

  // Applicant records are personal data: only the roles in the approval workflow,
  // the Registrar and Administrators may read them.
  const readers = [
    ROLES.ADMISSIONS_OFFICER,
    ROLES.HOD,
    ROLES.DEAN,
    ROLES.REGISTRAR,
    ROLES.ADMIN,
  ];

  router.get(
    '/',
    authorize(...readers),
    validateRequest({ query: listApplicationsQuerySchema }),
    controller.list,
  );
  router.get(
    '/:applicationNo',
    authorize(...readers),
    validateRequest({ params: applicationNoParamSchema }),
    controller.getByApplicationNo,
  );

  return router;
}
