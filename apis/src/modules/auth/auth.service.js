import { SignJWT, jwtVerify } from 'jose';
import { AccountInactiveError, UnauthorizedError } from '../../shared/errors/app-error.js';
import { verifyAgainstDecoy, verifyPassword } from '../../shared/auth/password.js';
import { TEMPORARY_PASSWORD } from '../../shared/auth/temporary-password.js';

/**
 * Portal authentication: email + password in, short-lived JWT out.
 *
 * The account record is Business Central's `CHU Portal User` (table 50176); this
 * service holds no account data of its own and has no fallback store. If BC cannot
 * be reached the login fails with the upstream error (503/504), never with a
 * pretend success and never by authenticating against a stale local copy.
 *
 * Design notes:
 *  - Password hashes are scrypt (see shared/auth/password.js). BC stores the opaque
 *    string and never verifies it; AL has no scrypt, so verification stays here.
 *  - A failed login always costs one password verification, including for an
 *    unknown email or an account whose credential was never set, so response timing
 *    does not reveal which staff emails exist.
 *  - The token carries the role and `ver`, the account's revocation counter. Every
 *    authenticated request re-reads the account, so disabling it, changing its role
 *    or resetting its password ends access immediately rather than at expiry.
 *  - Tokens without `ver` are legacy: they could only have been minted before the
 *    move to BC (or by someone holding the signing secret) and expire within the
 *    token TTL. They are accepted so a deployment cutover does not sign everyone
 *    out mid-session, but they never skip a role check.
 */
export function createAuthService({ authConfig, userRepository, logger }) {
  const secret = new TextEncoder().encode(authConfig.jwtSecret);
  const { issuer, audience, tokenTtlMinutes } = authConfig;

  /** Signs a token for a stored account. Shared by login and password change. */
  async function issueToken(user, { mustChangePassword = user.mustChangePassword === true } = {}) {
    const accessToken = await new SignJWT({
      role: user.role,
      name: user.name,
      email: user.email,
      ver: user.tokenVersion ?? 0,
      mustChangePassword,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(String(user.id || user.email))
      .setIssuer(issuer)
      .setAudience(audience)
      .setIssuedAt()
      .setExpirationTime(`${tokenTtlMinutes}m`)
      .sign(secret);

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: tokenTtlMinutes * 60,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  }

  async function login({ email, password }) {
    // Two reads, both hit BC even when the account is unknown, so the failure path
    // has the same shape (and the same two round trips) as the success path.
    const user = await userRepository.findByEmail(email);
    const passwordHash = await userRepository.getPasswordHash(email);
    const hasCredential = typeof passwordHash === 'string' && passwordHash !== '';

    const passwordMatches =
      user && hasCredential
        ? await verifyPassword(password, passwordHash)
        : await verifyAgainstDecoy(password);

    // One message for every credential failure: wrong email, wrong password, no
    // credential. An inactive account is only reported after its password matched,
    // so this cannot be used to discover which emails exist.
    if (!user || !passwordMatches) {
      logger.warn('login rejected', { email: String(email ?? '').slice(0, 120) });
      throw new UnauthorizedError('Invalid email or password');
    }

    // Student accounts are created inactive because admission is not approved yet,
    // but applicants must be able to sign in to follow their application. Staff
    // accounts keep the stricter rule: an inactive one cannot sign in at all.
    if (user.active === false && user.role !== 'STUDENT') {
      logger.warn('login rejected: account is inactive', { userId: user.id, role: user.role });
      throw new AccountInactiveError();
    }

    // Best-effort audit: a failed last-login stamp must not fail a valid sign-in.
    void userRepository.touchLastLogin(user.email);

    logger.info('login succeeded', { userId: user.id, role: user.role });
    return issueToken(user, { mustChangePassword: password === TEMPORARY_PASSWORD });
  }

  /**
   * Verified token payload. Throws UnauthorizedError for anything wrong — expired,
   * wrong issuer/audience, tampered signature, missing claims, or an account that
   * has since been disabled, deleted, signed out or re-roled.
   */
  async function verifyToken(token) {
    let payload;
    try {
      ({ payload } = await jwtVerify(token, secret, {
        issuer,
        audience,
        algorithms: ['HS256'],
      }));
    } catch {
      throw new UnauthorizedError('The access token is invalid or has expired');
    }

    if (!payload.sub || typeof payload.role !== 'string' || typeof payload.email !== 'string') {
      throw new UnauthorizedError('The access token is missing required claims');
    }

    if (payload.ver === undefined) {
      // Legacy token (pre-BC). Bounded by the token lifetime; see the note above.
      return {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
        role: payload.role,
        customerNo: null,
        mustChangePassword: payload.mustChangePassword === true,
      };
    }

    // The account is the authority, not the token: a disabled account or a stale
    // revocation counter ends the session now, not at expiry.
    const user = await userRepository.findByEmail(payload.email);

    const disabled = user?.active === false && user.role !== 'STUDENT';

    if (!user || disabled || user.tokenVersion !== Number(payload.ver)) {
      throw new UnauthorizedError('Your session has ended. Sign in again.');
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      customerNo: user.customerNo,
      mustChangePassword: payload.mustChangePassword === true,
    };
  }

  /**
   * Ends every session this account has, everywhere.
   *
   * The counter is a property of the account, so signing out on one browser also
   * ends that user's other tabs and machines. `revoked` is false only when the
   * account vanished between verification and this call.
   */
  async function logout(email) {
    const version = await userRepository.bumpTokenVersion(email);

    logger.info('logout', { email, tokenVersion: version });
    return { revoked: typeof version === 'number' && version >= 0 };
  }

  return { login, verifyToken, logout, issueToken };
}
