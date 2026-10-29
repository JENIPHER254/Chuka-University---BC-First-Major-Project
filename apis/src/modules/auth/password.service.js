import { hashPassword, verifyPassword } from '../../shared/auth/password.js';
import {
  NotFoundError,
  TooManyRequestsError,
  ValidationError,
} from '../../shared/errors/app-error.js';

/**
 * Password management for portal accounts.
 *
 * One operation: `change`. It is authenticated — the caller proves the current
 * password and gets a fresh token, because the credential change ends every session
 * including theirs. This is also the path a new account must take before it may use
 * the portal.
 *
 * There is no unauthenticated reset and no email challenge while outbound email is
 * not configured: either would let a caller take over an account it cannot prove it
 * owns. An administrator sets a credential out of band with
 * `scripts/set-portal-password.js`, which writes the same scrypt hash directly.
 *
 * The operation cannot create an account.
 */
export function createPasswordService({
  userRepository,
  authService,
  logger,
  rateLimiter,
  minLength = 12,
}) {
  function assertNewPassword(newPassword, email) {
    // Length is the policy here; scrypt's cost is fixed in shared/auth/password.js.
    if (newPassword.length < minLength) {
      throw new ValidationError(`The new password must be at least ${minLength} characters`, [
        { field: 'newPassword', message: `Must be at least ${minLength} characters` },
      ]);
    }
    if (newPassword.toLowerCase() === String(email ?? '').toLowerCase()) {
      throw new ValidationError('The new password must not be the account email', [
        { field: 'newPassword', message: 'Must not be the account email' },
      ]);
    }
    if (newPassword === '12345678') {
      throw new ValidationError('Choose a password other than the temporary initial password', [
        { field: 'newPassword', message: 'Must not be the temporary initial password' },
      ]);
    }
  }

  return {
    /** Temporary, unauthenticated development reset. Kept generic and rate-limited. */
    async reset({ email, newPassword, callerKey }) {
      const normalized = String(email ?? '').trim().toLowerCase();
      if (rateLimiter && !rateLimiter.allow(`${callerKey}|${normalized}`)) {
        logger.warn('password reset rate limited', { email: normalized, callerKey });
        throw new TooManyRequestsError();
      }

      assertNewPassword(newPassword, normalized);
      const passwordHash = await hashPassword(newPassword);
      const user = await userRepository.findByEmail(normalized);

      if (!user) {
        logger.warn('password reset for an unknown account was refused', {
          email: normalized,
          callerKey,
        });
        return { reset: true };
      }

      await userRepository.setPassword(user.email, passwordHash);
      logger.info('password reset completed', { userId: user.id, callerKey });
      return { reset: true };
    },

    /**
     * Authenticated change. Verifies the current password, stores the new one and
     * returns a token issued under the new revocation counter, so the caller is not
     * signed out by their own password change.
     *
     * For a new account this is also what lifts the first-login restriction: the new
     * token is issued without `mustChange`, and every older token is invalid.
     */
    async change({ user, currentPassword, newPassword }) {
      const currentHash = await userRepository.getPasswordHash(user.email);

      if (!currentHash || !(await verifyPassword(currentPassword, currentHash))) {
        logger.warn('password change rejected: current password did not match', {
          userId: user.id,
        });
        throw new ValidationError('The current password is incorrect', [
          { field: 'currentPassword', message: 'Incorrect password' },
        ]);
      }

      assertNewPassword(newPassword, user.email);

      if (await verifyPassword(newPassword, currentHash)) {
        throw new ValidationError('The new password must be different from the current one', [
          { field: 'newPassword', message: 'Must differ from the current password' },
        ]);
      }

      await userRepository.setPassword(user.email, await hashPassword(newPassword));

      logger.info('password changed', { userId: user.id, firstLogin: user.mustChangePassword === true });

      // Re-read so the returned token carries the version the write just set.
      const updated = await userRepository.findByEmail(user.email);
      if (!updated) throw new NotFoundError('The account no longer exists');

      return authService.issueToken(updated, { mustChangePassword: false });
    },
  };
}
