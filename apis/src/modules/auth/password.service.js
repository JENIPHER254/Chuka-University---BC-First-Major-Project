import { hashPassword, verifyPassword } from '../../shared/auth/password.js';
import {
  NotFoundError,
  TooManyRequestsError,
  ValidationError,
} from '../../shared/errors/app-error.js';

/**
 * Password management for portal accounts.
 *
 * Two distinct operations, deliberately not merged:
 *
 *  - `change` is authenticated: the caller proves the current password and gets a
 *    fresh token, because the credential change ends every session including theirs.
 *  - `reset` is the temporary development flow: for an existing account only, with
 *    no OTP and no prior authentication, as explicitly requested for this phase.
 *    That is an account-takeover risk in production and is guarded here by a rate
 *    limit, a generic response that never reveals whether an account exists, an
 *    audit log line, a minimum length, and the same token revocation as `change`.
 *
 * Neither operation can create an account. A reset for an unknown email writes
 * nothing — it still performs a full scrypt hash so the response time does not
 * disclose whether the address is registered.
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
  }

  return {
    /**
     * Unauthenticated reset for an existing account (development phase only).
     * Returns the same result whether or not the account exists.
     */
    async reset({ email, newPassword, callerKey }) {
      const normalized = String(email ?? '').trim().toLowerCase();

      // Key on caller + account so one address cannot be hammered from one place,
      // and one caller cannot spray many addresses.
      if (!rateLimiter.allow(`${callerKey}|${normalized}`)) {
        logger.warn('password reset rate limited', { email: normalized, callerKey });
        throw new TooManyRequestsError();
      }

      assertNewPassword(newPassword, normalized);

      // Hash before the existence check, and hash even when there is no account, so
      // the work — and therefore the response time — is the same either way.
      const passwordHash = await hashPassword(newPassword);
      const user = await userRepository.findByEmail(normalized);

      if (!user) {
        logger.warn('password reset for an unknown account was refused', { email: normalized, callerKey });
        return { reset: true };
      }

      await userRepository.setPassword(user.email, passwordHash);

      // Never log the password or the hash — only which account was affected.
      logger.info('password reset completed', { userId: user.id, callerKey });

      return { reset: true };
    },

    /**
     * Authenticated change. Verifies the current password, stores the new one and
     * returns a token issued under the new revocation counter, so the caller is not
     * signed out by their own password change.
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

      logger.info('password changed', { userId: user.id });

      // Re-read so the returned token carries the version the write just set.
      const updated = await userRepository.findByEmail(user.email);
      if (!updated) throw new NotFoundError('The account no longer exists');

      return authService.issueToken(updated);
    },
  };
}
