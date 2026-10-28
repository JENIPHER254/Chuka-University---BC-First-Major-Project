import { SignJWT, jwtVerify } from 'jose';
import { UnauthorizedError } from '../../shared/errors/app-error.js';
import { verifyAgainstDecoy, verifyPassword } from '../../shared/auth/password.js';

/**
 * Portal authentication: email + password in, short-lived JWT out.
 *
 * Design notes:
 *  - Password hashes are scrypt (see shared/auth/password.js); the plaintext is
 *    never stored, logged or returned.
 *  - A failed login always costs one password verification, including for an
 *    unknown email, so response timing does not reveal which staff emails exist.
 *  - The token carries the role. A role in a request body is ignored everywhere;
 *    `req.user` is the only authority.
 *  - Tokens are HS256 with a server-side secret. If the university later adopts
 *    Entra ID, only `verifyToken` changes — routes and roles stay as they are.
 */
export function createAuthService({ authConfig, userStore, logger }) {
  const secret = new TextEncoder().encode(authConfig.jwtSecret);
  const { issuer, audience, tokenTtlMinutes } = authConfig;

  async function login({ email, password }) {
    const user = await userStore.findByEmail(email);

    const passwordMatches = user
      ? await verifyPassword(password, user.passwordHash)
      : await verifyAgainstDecoy(password);

    // One message for every failure: wrong email, wrong password, disabled user.
    if (!user || !passwordMatches || user.active === false) {
      logger.warn('login rejected', { email: String(email ?? '').slice(0, 120) });
      throw new UnauthorizedError('Invalid email or password');
    }

    const accessToken = await new SignJWT({ role: user.role, name: user.name, email: user.email })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(String(user.id))
      .setIssuer(issuer)
      .setAudience(audience)
      .setIssuedAt()
      .setExpirationTime(`${tokenTtlMinutes}m`)
      .sign(secret);

    logger.info('login succeeded', { userId: user.id, role: user.role });

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: tokenTtlMinutes * 60,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    };
  }

  /**
   * Verified token payload. Throws UnauthorizedError for anything wrong —
   * expired, wrong issuer/audience, tampered signature, missing claims.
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

    if (!payload.sub || typeof payload.role !== 'string' || payload.role === '') {
      throw new UnauthorizedError('The access token is missing required claims');
    }

    return {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
      role: payload.role,
    };
  }

  return { login, verifyToken };
}
