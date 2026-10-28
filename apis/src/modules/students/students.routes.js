import { Router } from 'express';
import { validateRequest } from '../../middleware/validateRequest.js';
import { authorize } from '../../middleware/authorize.js';
import { ROLES } from '../../shared/constants/roles.js';
import { createStudentsController } from './students.controller.js';
import { createStudentsService } from './students.service.js';
import { listStudentsQuerySchema, studentNoParamSchema } from './students.validation.js';

/**
 * Read routes for admitted students.
 *
 * The student's standard Customer data (posting groups, balances) is NOT exposed
 * here: that lives in the standard BC APIs and requires a separate, verified
 * permission decision. `customerNo` is the link when that is added.
 */
export function createStudentsRouter({ students }) {
  const router = Router();
  const controller = createStudentsController({
    service: createStudentsService({ resource: students }),
  });

  const readers = [ROLES.ADMISSIONS_OFFICER, ROLES.REGISTRAR, ROLES.FINANCE, ROLES.ADMIN];

  router.get(
    '/',
    authorize(...readers),
    validateRequest({ query: listStudentsQuerySchema }),
    controller.list,
  );
  router.get(
    '/:no',
    authorize(...readers),
    validateRequest({ params: studentNoParamSchema }),
    controller.getByNo,
  );

  return router;
}
