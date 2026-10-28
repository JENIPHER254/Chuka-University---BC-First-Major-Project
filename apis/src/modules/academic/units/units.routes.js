import { Router } from 'express';
import { validateRequest } from '../../../middleware/validateRequest.js';
import { authorize } from '../../../middleware/authorize.js';
import { STAFF_ROLES } from '../../../shared/constants/roles.js';
import { createUnitsController } from './units.controller.js';
import { createUnitsService } from './units.service.js';
import {
  listUnitsBodySchema,
  listUnitsQuerySchema,
  unitCodeBodySchema,
} from './units.validation.js';

export function createUnitsRouter({ academic }) {
  const router = Router();
  const controller = createUnitsController({
    service: createUnitsService({ resource: academic }),
  });

  // GET is the portal's read contract; the POST forms are kept as aliases.
  router.get(
    '/',
    authorize(...STAFF_ROLES),
    validateRequest({ query: listUnitsQuerySchema }),
    controller.list,
  );
  router.get(
    '/:code',
    authorize(...STAFF_ROLES),
    validateRequest({ params: unitCodeBodySchema }),
    controller.getByCode,
  );

  router.post(
    '/list',
    authorize(...STAFF_ROLES),
    validateRequest({ body: listUnitsBodySchema }),
    controller.list,
  );
  router.post(
    '/get',
    authorize(...STAFF_ROLES),
    validateRequest({ body: unitCodeBodySchema }),
    controller.getByCode,
  );

  return router;
}
