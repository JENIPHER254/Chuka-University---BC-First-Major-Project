import { Router } from 'express';
import { validateRequest } from '../../../middleware/validateRequest.js';
import { authorize } from '../../../middleware/authorize.js';
import { ROLES, STAFF_ROLES } from '../../../shared/constants/roles.js';
import { createProgrammesResource } from '../../../integrations/business-central/resources/programmes.resource.js';
import { createProgrammesController } from './programmes.controller.js';
import { createProgrammesService } from './programmes.service.js';
import {
  createProgrammeBodySchema,
  listProgrammesBodySchema,
  listProgrammesQuerySchema,
  programmeCodeBodySchema,
  updateProgrammeBodySchema,
} from './programmes.validation.js';

/**
 * Programmes routes.
 *
 * Routes declare paths and middleware only; the dependency chain
 * (resource → service → controller) is wired once here, which is what lets the
 * service and controller be tested without Express.
 *
 * Authentication is enforced by the `/api/v1` router in app.js; each route adds
 * its own role gate. Read access requires a staff role, and master-data writes
 * require the Administrator or Registrar role.
 *
 * @param {object} options
 * @param {ReturnType<import('../../../integrations/business-central/bc.client.js').createBcClient>} options.bc
 */
export function createProgrammesRouter({ bc }) {
  const router = Router();
  const service = createProgrammesService({ resource: createProgrammesResource({ bc }) });
  const controller = createProgrammesController({ service });

  // Programme master data is readable by every staff role. Writes change
  // academic setup, so they are limited to the Registrar and Administrators.
  //
  // GET is the portal's read contract: parameters travel in the URL, which is what
  // browsers, caches, bookmarks and the Swagger "Try it out" panel expect. The
  // POST forms below are kept as non-breaking aliases for existing callers. Both
  // reach the same controller, so they cannot drift apart.
  router.get(
    '/',
    authorize(...STAFF_ROLES, ROLES.VICE_CHANCELLOR),
    validateRequest({ query: listProgrammesQuerySchema }),
    controller.list,
  );
  router.get(
    '/:code',
    authorize(...STAFF_ROLES, ROLES.VICE_CHANCELLOR),
    // Same rules as the body key, so the path key reuses that schema.
    validateRequest({ params: programmeCodeBodySchema }),
    controller.getByCode,
  );

  router.post(
    '/',
    authorize(ROLES.REGISTRAR, ROLES.ADMIN),
    validateRequest({ body: createProgrammeBodySchema }),
    controller.create,
  );
  router.patch(
    '/:code',
    authorize(ROLES.REGISTRAR, ROLES.ADMIN),
    validateRequest({ params: programmeCodeBodySchema, body: updateProgrammeBodySchema }),
    controller.update,
  );
  router.delete(
    '/:code',
    authorize(ROLES.REGISTRAR, ROLES.ADMIN),
    validateRequest({ params: programmeCodeBodySchema }),
    controller.delete,
  );

  router.post(
    '/list',
    authorize(...STAFF_ROLES, ROLES.VICE_CHANCELLOR),
    validateRequest({ body: listProgrammesBodySchema }),
    controller.list,
  );
  router.post(
    '/get',
    authorize(...STAFF_ROLES, ROLES.VICE_CHANCELLOR),
    validateRequest({ body: programmeCodeBodySchema }),
    controller.getByCode,
  );

  return router;
}
