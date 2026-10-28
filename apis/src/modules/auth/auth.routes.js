import { Router } from 'express';
import { validateRequest } from '../../middleware/validateRequest.js';
import { createAuthenticate } from '../../middleware/authenticate.js';
import { createAuthController } from './auth.controller.js';
import { loginBodySchema } from './auth.validation.js';

/**
 * Authentication routes. Mounted at /api/v1/auth, *outside* the global
 * authentication guard — /login must be reachable without a token.
 *
 * Rate limiting is not implemented yet (Phase 8): until it is, login is the one
 * endpoint where an attacker can spend CPU on purpose (each attempt costs a
 * scrypt verification).
 */
export function createAuthRouter({ authService }) {
  const router = Router();
  const controller = createAuthController({ authService });
  const authenticate = createAuthenticate({ authService });

  router.post('/login', validateRequest({ body: loginBodySchema }), controller.login);
  router.get('/me', authenticate, controller.me);

  return router;
}
