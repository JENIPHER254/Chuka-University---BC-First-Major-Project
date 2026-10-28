import { Router } from 'express';
import { validateRequest } from '../../../middleware/validateRequest.js';
import { authorize } from '../../../middleware/authorize.js';
import { STAFF_ROLES } from '../../../shared/constants/roles.js';
import { createUnitsController } from './units.controller.js';
import { createUnitsService } from './units.service.js';
import { listUnitsQuerySchema, unitCodeParamSchema } from './units.validation.js';

export function createUnitsRouter({ academic }) {
  const router = Router();
  const controller = createUnitsController({
    service: createUnitsService({ resource: academic }),
  });

  router.get(
    '/',
    authorize(...STAFF_ROLES),
    validateRequest({ query: listUnitsQuerySchema }),
    controller.list,
  );
  router.get(
    '/:code',
    authorize(...STAFF_ROLES),
    validateRequest({ params: unitCodeParamSchema }),
    controller.getByCode,
  );

  return router;
}
