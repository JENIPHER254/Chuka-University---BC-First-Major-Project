import { Router } from 'express';
import { validateRequest } from '../../../middleware/validateRequest.js';
import { authorize } from '../../../middleware/authorize.js';
import { ROLES, STAFF_ROLES } from '../../../shared/constants/roles.js';
import { createUnitsController } from './units.controller.js';
import { createUnitsService } from './units.service.js';
import {
  createUnitBodySchema,
  listUnitsBodySchema,
  listUnitsQuerySchema,
  unitCodeBodySchema,
  updateUnitBodySchema,
} from './units.validation.js';

export function createUnitsRouter({ academic }) {
  const router = Router();
  const controller = createUnitsController({
    service: createUnitsService({ resource: academic }),
  });

  // GET is the portal's read contract; the POST forms are kept as aliases.
  router.get(
    '/',
    authorize(...STAFF_ROLES, ROLES.VICE_CHANCELLOR),
    validateRequest({ query: listUnitsQuerySchema }),
    controller.list,
  );
  router.get(
    '/:code',
    authorize(...STAFF_ROLES, ROLES.VICE_CHANCELLOR),
    validateRequest({ params: unitCodeBodySchema }),
    controller.getByCode,
  );

  // Creating a unit is academic-setup work: Registrar and Administrator only.
  router.post(
    '/',
    authorize(ROLES.REGISTRAR, ROLES.ADMIN),
    validateRequest({ body: createUnitBodySchema }),
    controller.create,
  );
  router.patch(
    '/:code',
    authorize(ROLES.REGISTRAR, ROLES.ADMIN),
    validateRequest({ params: unitCodeBodySchema, body: updateUnitBodySchema }),
    controller.update,
  );
  router.delete(
    '/:code',
    authorize(ROLES.REGISTRAR, ROLES.ADMIN),
    validateRequest({ params: unitCodeBodySchema }),
    controller.delete,
  );

  router.post(
    '/list',
    authorize(...STAFF_ROLES, ROLES.VICE_CHANCELLOR),
    validateRequest({ body: listUnitsBodySchema }),
    controller.list,
  );
  router.post(
    '/get',
    authorize(...STAFF_ROLES, ROLES.VICE_CHANCELLOR),
    validateRequest({ body: unitCodeBodySchema }),
    controller.getByCode,
  );

  return router;
}
