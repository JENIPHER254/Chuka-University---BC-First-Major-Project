import { sendSuccess } from '../../shared/responses/respond.js';

/**
 * Auth controller.
 *
 * The login response is intentionally the only place a token is returned; the
 * body carries `expiresIn` so the frontend can refresh before expiry instead of
 * discovering a 401 mid-workflow.
 */
export function createAuthController({ authService }) {
  return {
    async login(req, res) {
      const result = await authService.login(req.validated.body);

      return sendSuccess(res, { data: result, message: 'Signed in successfully' });
    },

    async me(req, res) {
      // req.user is already verified by the authenticate middleware; returning the
      // token's view of the identity (not the database's) keeps one source of truth
      // for the life of the token.
      return sendSuccess(res, {
        data: { id: req.user.id, email: req.user.email, name: req.user.name, role: req.user.role },
        message: 'Identity retrieved successfully',
      });
    },
  };
}
