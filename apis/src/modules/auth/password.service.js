import { SignJWT, jwtVerify } from 'jose';
import { hashPassword, verifyPassword } from '../../shared/auth/password.js';
import {
  EmailDeliveryError,
  EmailNotConfiguredError,
  NotFoundError,
  TooManyRequestsError,
  UnauthorizedError,
  ValidationError,
} from '../../shared/errors/app-error.js';

/**
 * Password management for portal accounts.
 *
 * Recovery uses a short-lived signed link delivered to the account email. The link
 * carries the current BC token version, so changing the password or revoking the
 * account invalidates it and all previously issued access tokens.
 */
export function createPasswordService({
  userRepository,
  authService,
  authConfig,
  passwordResetMailer,
  logger,
  requestRateLimiter,
  completionRateLimiter,
  minLength = 12,
}) {
  const secret = new TextEncoder().encode(authConfig.jwtSecret);
  const resetTokenTtl = '20m';
  const { issuer, audience } = authConfig;

  async function createRecoveryToken(user, purpose) {
    return new SignJWT({
      email: user.email,
      ver: user.tokenVersion ?? 0,
      purpose,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(String(user.id || user.email))
      .setIssuer(issuer)
      .setAudience(audience)
      .setIssuedAt()
      .setExpirationTime(resetTokenTtl)
      .sign(secret);
  }

  async function deliverSetupLink(user) {
    if (!passwordResetMailer?.enabled) throw new EmailNotConfiguredError();

    try {
      await passwordResetMailer.sendSetupLink({
        user,
        token: await createRecoveryToken(user, 'password-setup'),
      });
    } catch (error) {
      logger.error('student password setup email delivery failed', {
        userId: user.id,
        code: error?.code ?? 'EMAIL_DELIVERY_FAILED',
      });
      throw new EmailDeliveryError(error);
    }

    logger.info('student password setup email sent', { userId: user.id });
  }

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

  function isRateLimited(limiter, key, email) {
    if (!limiter || limiter.allow(key)) return false;
    logger.warn('password recovery rate limited', { email, callerKey: key });
    throw new TooManyRequestsError();
  }

  return {
    async requestReset({ email, callerKey }) {
      const normalized = String(email ?? '').trim().toLowerCase();
      isRateLimited(requestRateLimiter, `request|${callerKey}|${normalized}`, normalized);

      if (!passwordResetMailer?.enabled) throw new EmailNotConfiguredError();
      const user = await userRepository.findByEmail(normalized);

      if (user && (user.active !== false || user.role === 'STUDENT')) {
        try {
          const currentHash = user.active === false
            ? await userRepository.getPasswordHash(user.email)
            : '';
          const purpose = user.active === false && !currentHash
            ? 'password-setup'
            : 'password-reset';
          const token = await createRecoveryToken(user, purpose);
          if (purpose === 'password-setup') {
            await passwordResetMailer.sendSetupLink({ user, token });
          } else {
            await passwordResetMailer.sendResetLink({ user, token });
          }
        } catch (error) {
          logger.error('password recovery email delivery failed', {
            userId: user.id,
            code: error?.code ?? 'EMAIL_DELIVERY_FAILED',
          });
          throw new EmailDeliveryError(error);
        }

        logger.info('password recovery email sent', { userId: user.id });
      }

      return { requested: true };
    },

    async completeReset({ token, newPassword, callerKey }) {
      isRateLimited(completionRateLimiter, `complete|${callerKey}`, callerKey);

      let payload;
      try {
        ({ payload } = await jwtVerify(token, secret, {
          issuer,
          audience,
          algorithms: ['HS256'],
        }));
      } catch {
        throw new UnauthorizedError('This password reset link is invalid or has expired');
      }

      if (
        !['password-reset', 'password-setup'].includes(payload.purpose) ||
        typeof payload.email !== 'string' ||
        typeof payload.sub !== 'string' ||
        !Number.isSafeInteger(payload.ver)
      ) {
        throw new UnauthorizedError('This password reset link is invalid or has expired');
      }

      const user = await userRepository.findByEmail(payload.email);
      if (
        !user ||
        String(user.id || user.email) !== payload.sub ||
        (user.tokenVersion ?? 0) !== payload.ver
      ) {
        throw new UnauthorizedError('This password reset link is invalid or has expired');
      }

      const currentHash = await userRepository.getPasswordHash(user.email);
      if (payload.purpose === 'password-setup') {
        if (user.active !== false || user.role !== 'STUDENT' || currentHash) {
          throw new UnauthorizedError('This password setup link is invalid or has expired');
        }
      } else if (user.active === false && user.role !== 'STUDENT') {
        throw new UnauthorizedError('This password reset link is invalid or has expired');
      }

      assertNewPassword(newPassword, user.email);
      if (currentHash && await verifyPassword(newPassword, currentHash)) {
        throw new ValidationError('The new password must be different from the current one', [
          { field: 'newPassword', message: 'Must differ from the current password' },
        ]);
      }

      const claimedVersion = await userRepository.bumpTokenVersion(user.email);
      if (claimedVersion !== payload.ver + 1) {
        throw new UnauthorizedError('This password reset link is invalid or has expired');
      }

      await userRepository.setPassword(user.email, await hashPassword(newPassword));
      logger.info('password reset completed', { userId: user.id });
      return { reset: true };
    },

    sendSetupLink: deliverSetupLink,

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
