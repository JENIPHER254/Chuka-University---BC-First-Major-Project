import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SignJWT } from 'jose';
import { hashPassword } from '../../shared/auth/password.js';
import { ROLES } from '../../shared/constants/roles.js';

/**
 * Auth fixtures.
 *
 * Tokens are signed with the same secret the test config carries, so a test can
 * exercise the real authenticate middleware and the real role gates without
 * reaching into private functions.
 */
export const TEST_JWT_SECRET = 'test-jwt-secret-for-unit-tests-0123456789';

export const TEST_ISSUER = 'chuka-university-api';
export const TEST_AUDIENCE = 'chuka-university-portal';

export function testAuthConfig(overrides = {}) {
  return {
    jwtSecret: TEST_JWT_SECRET,
    ephemeralSecret: false,
    tokenTtlMinutes: 60,
    issuer: TEST_ISSUER,
    audience: TEST_AUDIENCE,
    usersFile: '',
    ...overrides,
  };
}

/**
 * Writes a real users file (scrypt hashes included) into a temp directory and
 * returns its path plus the plaintext passwords for the login tests.
 */
export async function createTestUsersFile(users = []) {
  const dir = await mkdtemp(join(tmpdir(), 'chuka-auth-'));
  const usersFile = join(dir, 'users.json');
  const prepared = [];

  for (const user of users) {
    prepared.push({
      id: user.id ?? `user-${prepared.length + 1}`,
      email: user.email,
      name: user.name ?? user.email,
      role: user.role ?? ROLES.HOD,
      active: user.active ?? true,
      passwordHash: await hashPassword(user.password),
    });
  }

  await writeFile(usersFile, JSON.stringify({ users: prepared }, null, 2), 'utf8');

  return { usersFile, users: prepared };
}

export async function signTestToken({ role = ROLES.ADMIN, id = 'test-user', name = 'Test User', email = 'test@chuka.ac.ke', expiresIn = '60m', secret = TEST_JWT_SECRET, issuer = TEST_ISSUER, audience = TEST_AUDIENCE } = {}) {
  return new SignJWT({ role, name, email })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(id)
    .setIssuer(issuer)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(new TextEncoder().encode(secret));
}

/** Authorization header for a role. */
export async function authHeaderFor(role) {
  return { authorization: `Bearer ${await signTestToken({ role })}` };
}
