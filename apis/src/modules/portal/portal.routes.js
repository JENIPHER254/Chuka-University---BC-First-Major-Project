import { Router } from 'express';
import { authorize } from '../../middleware/authorize.js';
import { ROLES } from '../../shared/constants/roles.js';
import { createPortalController } from './portal.controller.js';
import { createPortalService } from './portal.service.js';

/**
 * Student self-service routes.
 *
 * STUDENT only, and every read is scoped to the token's email. There is no
 * `:applicationNo` path: a student asking for their own record cannot ask for
 * somebody else's, because the endpoint never accepts an identifier from them.
 */
export function createPortalRouter({ applications, students, programmes, finance, registration, logger }) {
  const router = Router();
  const controller = createPortalController({
    service: createPortalService({
      applications,
      students,
      programmes,
      finance,
      registration,
      logger,
    }),
  });

  router.get('/me', authorize(ROLES.STUDENT), controller.me);

  return router;
}
