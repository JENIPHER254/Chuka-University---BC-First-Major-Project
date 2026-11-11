import { sendSuccess } from '../../shared/responses/respond.js';

/**
 * Auth controller.
 *
 * The login response is intentionally the only place a token is returned; the
 * body carries `expiresIn` so the frontend can refresh before expiry instead of
 * discovering a 401 mid-workflow.
 *
 * The reset request response is deliberately identical for a known and an unknown
 * account so it cannot be used to discover registered email addresses.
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

    async requestPasswordReset(req, res) {
      const { email } = req.validated.body;

      await passwordService.requestReset({ email, callerKey: req.ip ?? 'unknown' });

      return sendSuccess(res, {
        data: { requested: true },
        message: 'If an active account matches that email, a password reset link has been sent.',
      });
    },

    async completePasswordReset(req, res) {
      await passwordService.completeReset({
        ...req.validated.body,
        callerKey: req.ip ?? 'unknown',
      });

      return sendSuccess(res, {
        data: { reset: true },
        message: 'Password reset successfully. You can now sign in with your new password.',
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
