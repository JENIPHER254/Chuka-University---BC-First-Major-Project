import { Router } from 'express';
import { validateRequest } from '../../../middleware/validateRequest.js';
import { authorize } from '../../../middleware/authorize.js';
import { ROLES, STAFF_ROLES } from '../../../shared/constants/roles.js';
import { createAcademicYearsController } from './academic-years.controller.js';
import { createAcademicYearsService } from './academic-years.service.js';
import {
  academicYearCodeBodySchema,
  createAcademicYearBodySchema,
  listAcademicYearsBodySchema,
  listAcademicYearsQuerySchema,
  updateAcademicYearBodySchema,
} from './academic-years.validation.js';

/**
 * @param {{ academic: ReturnType<import('../../../integrations/business-central/resources/academic.resource.js').createAcademicResource> }} deps
 */
export function createAcademicYearsRouter({ academic }) {
  const router = Router();
  const controller = createAcademicYearsController({
    service: createAcademicYearsService({ resource: academic }),
  });

  // GET is the portal's read contract; the POST forms are kept as aliases.
  router.get(
    '/',
    authorize(...STAFF_ROLES, ROLES.VICE_CHANCELLOR),
    validateRequest({ query: listAcademicYearsQuerySchema }),
    controller.list,
  );
  router.get(
    '/:code',
    authorize(...STAFF_ROLES, ROLES.VICE_CHANCELLOR),
    validateRequest({ params: academicYearCodeBodySchema }),
    controller.getByCode,
  );

  // Creating an academic year is academic-setup work: Registrar and Administrator.
  router.post(
    '/',
    authorize(ROLES.REGISTRAR, ROLES.ADMIN),
    validateRequest({ body: createAcademicYearBodySchema }),
    controller.create,
  );
  router.patch(
    '/:code',
    authorize(ROLES.REGISTRAR, ROLES.ADMIN),
    validateRequest({ params: academicYearCodeBodySchema, body: updateAcademicYearBodySchema }),
    controller.update,
  );
  router.delete(
    '/:code',
    authorize(ROLES.REGISTRAR, ROLES.ADMIN),
    validateRequest({ params: academicYearCodeBodySchema }),
    controller.delete,
  );

  router.post(
    '/list',
    authorize(...STAFF_ROLES, ROLES.VICE_CHANCELLOR),
    validateRequest({ body: listAcademicYearsBodySchema }),
    controller.list,
  );
  router.post(
    '/get',
    authorize(...STAFF_ROLES, ROLES.VICE_CHANCELLOR),
    validateRequest({ body: academicYearCodeBodySchema }),
    controller.getByCode,
  );

  return router;
}
