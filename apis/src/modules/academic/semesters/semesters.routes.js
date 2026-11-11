import { Router } from 'express';
import { validateRequest } from '../../../middleware/validateRequest.js';
import { authorize } from '../../../middleware/authorize.js';
import { ROLES, STAFF_ROLES } from '../../../shared/constants/roles.js';
import { createSemestersController } from './semesters.controller.js';
import { createSemestersService } from './semesters.service.js';
import {
  createSemesterBodySchema,
  listSemestersBodySchema,
  listSemestersQuerySchema,
  semesterCodeBodySchema,
  updateSemesterBodySchema,
} from './semesters.validation.js';

export function createSemestersRouter({ academic }) {
  const router = Router();
  const controller = createSemestersController({
    service: createSemestersService({ resource: academic }),
  });

  // GET is the portal's read contract; the POST forms are kept as aliases.
  router.get(
    '/',
    authorize(...STAFF_ROLES, ROLES.VICE_CHANCELLOR),
    validateRequest({ query: listSemestersQuerySchema }),
    controller.list,
  );
  router.get(
    '/:code',
    authorize(...STAFF_ROLES, ROLES.VICE_CHANCELLOR),
    validateRequest({ params: semesterCodeBodySchema }),
    controller.getByCode,
  );

  // Creating a semester is academic-setup work: Registrar and Administrator only.
  // A semester must exist before any student can be registered into it.
  router.post(
    '/',
    authorize(ROLES.REGISTRAR, ROLES.ADMIN),
    validateRequest({ body: createSemesterBodySchema }),
    controller.create,
  );
  router.patch(
    '/:code',
    authorize(ROLES.REGISTRAR, ROLES.ADMIN),
    validateRequest({ params: semesterCodeBodySchema, body: updateSemesterBodySchema }),
    controller.update,
  );
  router.delete(
    '/:code',
    authorize(ROLES.REGISTRAR, ROLES.ADMIN),
    validateRequest({ params: semesterCodeBodySchema }),
    controller.delete,
  );

  router.post(
    '/list',
    authorize(...STAFF_ROLES, ROLES.VICE_CHANCELLOR),
    validateRequest({ body: listSemestersBodySchema }),
    controller.list,
  );
  router.post(
    '/get',
    authorize(...STAFF_ROLES, ROLES.VICE_CHANCELLOR),
    validateRequest({ body: semesterCodeBodySchema }),
    controller.getByCode,
  );

  return router;
}
