import { Router } from 'express';
import { validateRequest } from '../../middleware/validateRequest.js';
import { authorize } from '../../middleware/authorize.js';
import { ROLES } from '../../shared/constants/roles.js';
import { createChargesController } from './charges.controller.js';
import { createChargesService } from './charges.service.js';
import {
  chargeCodeBodySchema,
  listChargesBodySchema,
  listChargesQuerySchema,
} from './charges.validation.js';

/**
 * Charge master data is readable here; writes (Phase 6) will go through this same
 * route module and require the Administrator role, because `studentCharges` is one
 * of the five API pages AL allows writes on.
 */
export function createChargesRouter({ finance }) {
  const router = Router();
  const controller = createChargesController({
    service: createChargesService({ resource: finance }),
  });

  const readers = [ROLES.FINANCE, ROLES.REGISTRAR, ROLES.ADMIN, ROLES.VICE_CHANCELLOR];

  // GET is the portal's read contract; the POST forms are kept as aliases.
  router.get(
    '/',
    authorize(...readers),
    validateRequest({ query: listChargesQuerySchema }),
    controller.list,
  );
  router.get(
    '/:chargeCode',
    authorize(...readers),
    validateRequest({ params: chargeCodeBodySchema }),
    controller.getByCode,
  );

  router.post(
    '/list',
    authorize(...readers),
    validateRequest({ body: listChargesBodySchema }),
    controller.list,
  );
  router.post(
    '/get',
    authorize(...readers),
    validateRequest({ body: chargeCodeBodySchema }),
    controller.getByCode,
  );

  return router;
}
