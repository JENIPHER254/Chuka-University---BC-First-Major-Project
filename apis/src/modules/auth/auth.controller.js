import { sendSuccess } from '../../shared/responses/respond.js';

/**
 * Auth controller.
 *
 * The login response is intentionally the only place a token is returned; the
 * body carries `expiresIn` so the frontend can refresh before expiry instead of
 * discovering a 401 mid-workflow.
 *
 * The reset response is deliberately identical for a known and an unknown account:
 * this endpoint must not become a way to discover which staff emails exist. It says
 * "if the account exists", and the server log records what actually happened.
 */
export function createAuthController({ authService, passwordService }) {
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
        data: {
          id: req.user.id,
          email: req.user.email,
          name: req.user.name,
          role: req.user.role,
          customerNo: req.user.customerNo ?? null,
        },
        message: 'Identity retrieved successfully',
      });
    },

    async logout(req, res) {
      // The token that authenticated this request dies here, along with every
      // other token for the same account. The response says so rather than
      // implying a client-side clear was all that happened.
      const { revoked } = await authService.logout(req.user.email);

      return sendSuccess(res, {
        data: { signedOut: true, revoked },
        message: 'Signed out. All access tokens for this account are now invalid.',
      });
    },

    async resetPassword(req, res) {
      const { email, newPassword } = req.validated.body;

      await passwordService.reset({ email, newPassword, callerKey: req.ip ?? 'unknown' });

      return sendSuccess(res, {
        data: { reset: true },
        message: 'If that account exists, its password has been reset. Sign in with the new password.',
      });
    },

    async changePassword(req, res) {
      const { currentPassword, newPassword } = req.validated.body;

      const result = await passwordService.change({
        user: req.user,
        currentPassword,
        newPassword,
      });

      return sendSuccess(res, {
        data: result,
        message: 'Password changed. Every other session for this account has ended.',
      });
    },
  };
}
