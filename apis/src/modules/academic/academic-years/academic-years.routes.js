import { Router } from 'express';
import { validateRequest } from '../../../middleware/validateRequest.js';
import { authorize } from '../../../middleware/authorize.js';
import { STAFF_ROLES } from '../../../shared/constants/roles.js';
import { createAcademicYearsController } from './academic-years.controller.js';
import { createAcademicYearsService } from './academic-years.service.js';
import {
  academicYearCodeParamSchema,
  listAcademicYearsQuerySchema,
} from './academic-years.validation.js';

/**
 * @param {{ academic: ReturnType<import('../../../integrations/business-central/resources/academic.resource.js').createAcademicResource> }} deps
 */
export function createAcademicYearsRouter({ academic }) {
  const router = Router();
  const controller = createAcademicYearsController({
    service: createAcademicYearsService({ resource: academic }),
  });

  router.get(
    '/',
    authorize(...STAFF_ROLES),
    validateRequest({ query: listAcademicYearsQuerySchema }),
    controller.list,
  );
  router.get(
    '/:code',
    authorize(...STAFF_ROLES),
    validateRequest({ params: academicYearCodeParamSchema }),
    controller.getByCode,
  );

  return router;
}
