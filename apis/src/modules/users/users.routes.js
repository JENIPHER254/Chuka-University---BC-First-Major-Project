import { Router } from 'express';
import { validateRequest } from '../../middleware/validateRequest.js';
import { authorize } from '../../middleware/authorize.js';
import { ROLES } from '../../shared/constants/roles.js';
import { createUsersController } from './users.controller.js';
import { createUsersService } from './users.service.js';
import {
  createUserBodySchema,
  listUsersQuerySchema,
  updateUserBodySchema,
  userEmailParamsSchema,
} from './users.validation.js';

/**
 * Portal account management. ADMIN only, enforced here and not merely hidden in
 * the UI.
 *
 * Paths follow the existing contract style: GET reads, POST writes with a JSON
 * body. The account is addressed by its email (the login identifier and the AL API
 * page key), which is URL-encoded by callers.
 *
 * There is deliberately no endpoint that sets a password: creation issues the
 * temporary initial password and `scripts/set-portal-password.js` owns recovery, so
 * an admin UI cannot mint a credential for someone else.
 */
export function createUsersRouter({ userRepository, logger }) {
  const router = Router();
  const controller = createUsersController({
    service: createUsersService({ userRepository, logger }),
  });

  const admin = [ROLES.ADMIN];

  router.get('/', authorize(...admin), validateRequest({ query: listUsersQuerySchema }), controller.list);

  router.get(
    '/:email',
    authorize(...admin),
    validateRequest({ params: userEmailParamsSchema }),
    controller.getByEmail,
  );

  router.post(
    '/',
    authorize(...admin),
    validateRequest({ body: createUserBodySchema }),
    controller.create,
  );

  router.post(
    '/:email',
    authorize(...admin),
    validateRequest({ params: userEmailParamsSchema, body: updateUserBodySchema }),
    controller.update,
  );

  return router;
}
