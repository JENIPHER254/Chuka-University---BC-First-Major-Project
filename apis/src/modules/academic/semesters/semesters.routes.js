import { Router } from 'express';
import { validateRequest } from '../../../middleware/validateRequest.js';
import { authorize } from '../../../middleware/authorize.js';
import { STAFF_ROLES } from '../../../shared/constants/roles.js';
import { createSemestersController } from './semesters.controller.js';
import { createSemestersService } from './semesters.service.js';
import { listSemestersQuerySchema, semesterCodeParamSchema } from './semesters.validation.js';

export function createSemestersRouter({ academic }) {
  const router = Router();
  const controller = createSemestersController({
    service: createSemestersService({ resource: academic }),
  });

  router.get(
    '/',
    authorize(...STAFF_ROLES),
    validateRequest({ query: listSemestersQuerySchema }),
    controller.list,
  );
  router.get(
    '/:code',
    authorize(...STAFF_ROLES),
    validateRequest({ params: semesterCodeParamSchema }),
    controller.getByCode,
  );

  return router;
}
