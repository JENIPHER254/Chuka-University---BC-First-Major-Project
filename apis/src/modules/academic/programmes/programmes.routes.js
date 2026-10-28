import { Router } from 'express';
import { validateRequest } from '../../../middleware/validateRequest.js';
import { authorize } from '../../../middleware/authorize.js';
import { STAFF_ROLES } from '../../../shared/constants/roles.js';
import { createProgrammesResource } from '../../../integrations/business-central/resources/programmes.resource.js';
import { createProgrammesController } from './programmes.controller.js';
import { createProgrammesService } from './programmes.service.js';
import { listProgrammesQuerySchema, programmeCodeParamSchema } from './programmes.validation.js';

/**
 * Programmes routes.
 *
 * Routes declare paths and middleware only; the dependency chain
 * (resource → service → controller) is wired once here, which is what lets the
 * service and controller be tested without Express.
 *
 * Authentication will be attached here in Phase 7 — read access will require a
 * portal identity, and master-data writes will require the Administrator or
 * Registrar role.
 *
 * @param {object} options
 * @param {ReturnType<import('../../../integrations/business-central/bc.client.js').createBcClient>} options.bc
 */
export function createProgrammesRouter({ bc }) {
  const router = Router();
  const service = createProgrammesService({ resource: createProgrammesResource({ bc }) });
  const controller = createProgrammesController({ service });

  // Programme master data is readable by every staff role; writes (Phase 6, still
  // to come) will be Administrator-only.
  router.get(
    '/',
    authorize(...STAFF_ROLES),
    validateRequest({ query: listProgrammesQuerySchema }),
    controller.list,
  );
  router.get(
    '/:code',
    authorize(...STAFF_ROLES),
    validateRequest({ params: programmeCodeParamSchema }),
    controller.getByCode,
  );

  return router;
}
