import { Router } from 'express';
import { validateRequest } from '../../middleware/validateRequest.js';
import { createAuthenticate } from '../../middleware/authenticate.js';
import { createAuthController } from './auth.controller.js';
import {
  loginBodySchema,
  passwordChangeBodySchema,
  passwordResetBodySchema,
} from './auth.validation.js';

/**
 * Authentication routes. Mounted at /api/v1/auth, *outside* the global
 * authentication guard — /login must be reachable without a token, and so must
 * /password/reset, which is the explicitly temporary unauthenticated flow.
 *
 * /logout, /me and /password/change are guarded by `authenticate` on this router:
 * they need a known identity, and handing an unauthenticated caller a "signed out"
 * or "password changed" response would be a lie.
 *
 * Accounts are Business Central records, so every call here can fail with the BC
 * error codes (503 BC_NOT_CONFIGURED, 502 BC_AUTH_FAILED, 504 BC_TIMEOUT) — and it
 * fails loudly rather than falling back to a local account store.
 */
export function createAuthRouter({ authService, passwordService }) {
  const router = Router();
  const controller = createAuthController({ authService, passwordService });
  const authenticate = createAuthenticate({ authService });

  router.post('/login', validateRequest({ body: loginBodySchema }), controller.login);
  router.get('/me', authenticate, controller.me);
  router.post('/logout', authenticate, controller.logout);

  router.post(
    '/password/reset',
    validateRequest({ body: passwordResetBodySchema }),
    controller.resetPassword,
  );
  router.post(
    '/password/change',
    authenticate,
    validateRequest({ body: passwordChangeBodySchema }),
    controller.changePassword,
  );

  return router;
}
