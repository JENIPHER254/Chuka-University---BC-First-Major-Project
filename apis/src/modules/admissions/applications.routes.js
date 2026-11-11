import { Router } from 'express';
import { validateRequest } from '../../middleware/validateRequest.js';
import { authorize } from '../../middleware/authorize.js';
import { ROLES } from '../../shared/constants/roles.js';
import { createApplicationsController } from './applications.controller.js';
import { createApplicationsService } from './applications.service.js';
import {
  applicationNoBodySchema,
  listApplicationsBodySchema,
  listApplicationsQuerySchema,
} from './applications.validation.js';

/**
 * Read routes for applications.
 *
 * Write routes live beside these, in application-actions.routes.js: `POST` calls
 * that delegate to codeunit 50153, never PATCHes on this read-only API page.
 * Authentication comes from the `/api/v1` router and each route adds its role
 * gate; this endpoint returns personal data, so keep it on a trusted network.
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
    ROLES.VICE_CHANCELLOR,
  ];

  // GET is the portal's read contract; the POST forms are kept as aliases.
  router.get(
    '/',
    authorize(...readers),
    validateRequest({ query: listApplicationsQuerySchema }),
    controller.list,
  );
  router.get(
    '/:applicationNo',
    authorize(...readers),
    validateRequest({ params: applicationNoBodySchema }),
    controller.getByApplicationNo,
  );

  router.post(
    '/list',
    authorize(...readers),
    validateRequest({ body: listApplicationsBodySchema }),
    controller.list,
  );
  router.post(
    '/get',
    authorize(...readers),
    validateRequest({ body: applicationNoBodySchema }),
    controller.getByApplicationNo,
  );

  return router;
}
