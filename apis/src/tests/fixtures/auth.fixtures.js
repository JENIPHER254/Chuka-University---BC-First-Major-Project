import { SignJWT } from 'jose';
import { hashPassword, verifyPassword } from '../../shared/auth/password.js';
import { ROLES } from '../../shared/constants/roles.js';

/**
 * Auth fixtures.
 *
 * Portal accounts live in Business Central, so the tests use an in-memory
 * repository that stands in for BC (the same interface the real repository
 * implements) instead of writing a users.json file. The password hashing is real
 * scrypt, so login, reset and change are exercised end to end.
 *
 * Tokens are signed with the same secret the test config carries, so a test can
 * exercise the real authenticate middleware and the real role gates.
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
    resetMaxPerHour: 5,
    ...overrides,
  };
}

/**
 * An in-memory stand-in for BC table 50176.
 *
 * Every method mirrors `createPortalUserRepository`: the API under test cannot tell
 * the difference, which is the point — swapping the store must not change behaviour
 * it can observe.
 */
export async function createTestPortalUsers(users = []) {
  const accounts = new Map();

  for (const [index, user] of users.entries()) {
    const email = String(user.email).trim().toLowerCase();
    accounts.set(email, {
      id: user.id ?? `11111111-1111-1111-1111-${String(index + 1).padStart(12, '0')}`,
      email,
      name: user.name ?? email,
      role: user.role ?? ROLES.HOD,
      department: user.department ?? '',
      faculty: user.faculty ?? '',
      phoneNo: user.phoneNo ?? '',
      customerNo: user.customerNo ?? null,
      active: user.active ?? true,
      tokenVersion: user.tokenVersion ?? 0,
      passwordHash: user.password ? await hashPassword(user.password) : '',
      lastLoginAt: null,
      passwordChangedAt: null,
      createdAt: new Date().toISOString(),
    });
  }

  function toAccount(entry) {
    const { passwordHash, ...rest } = entry;
    return { ...rest };
  }

  const repository = {
    /** Test-only: inspect the hash material without going through the API. */
    _accounts: accounts,

    async findByEmail(email) {
      const entry = accounts.get(String(email ?? '').trim().toLowerCase());
      return entry ? toAccount(entry) : undefined;
    },

    async list({ top = 50, skip = 0 } = {}) {
      const all = [...accounts.values()].map(toAccount);
      const items = all.slice(skip, skip + top);
      return { items, truncated: false, pages: 1, total: all.length };
    },

    async getPasswordHash(email) {
      return accounts.get(String(email ?? '').trim().toLowerCase())?.passwordHash ?? '';
    },

    async create(payload) {
      const email = String(payload.email).trim().toLowerCase();
      if (accounts.has(email)) throw new Error('A portal account for this email already exists');
      const entry = {
        id: `11111111-1111-1111-1111-${String(accounts.size + 1).padStart(12, '0')}`,
        email,
        name: payload.name,
        role: payload.role,
        department: payload.department ?? '',
        faculty: payload.faculty ?? '',
        phoneNo: payload.phoneNo ?? '',
        customerNo: payload.customerNo ?? null,
        active: payload.active ?? true,
        tokenVersion: 0,
        passwordHash: '',
        lastLoginAt: null,
        passwordChangedAt: null,
        createdAt: new Date().toISOString(),
      };
      accounts.set(email, entry);
      return toAccount(entry);
    },

    async update(email, patch) {
      const key = String(email).trim().toLowerCase();
      const entry = accounts.get(key);
      if (!entry) return undefined;

      const next = { ...entry, ...patch };
      next.email = String(next.email).trim().toLowerCase();

      if (patch.role !== undefined && patch.role !== entry.role) next.tokenVersion += 1;
      if (patch.active !== undefined && patch.active !== entry.active) next.tokenVersion += 1;

      accounts.delete(key);
      accounts.set(next.email, next);
      return toAccount(next);
    },

    async setPassword(email, passwordHash) {
      const entry = accounts.get(String(email).trim().toLowerCase());
      if (!entry) throw new Error('No portal account exists for this email');
      entry.passwordHash = passwordHash;
      entry.passwordChangedAt = new Date().toISOString();
      entry.tokenVersion += 1;
    },

    async bumpTokenVersion(email) {
      const entry = accounts.get(String(email).trim().toLowerCase());
      if (!entry) return -1;
      entry.tokenVersion += 1;
      return entry.tokenVersion;
    },

    async touchLastLogin(email) {
      const entry = accounts.get(String(email).trim().toLowerCase());
      if (entry) entry.lastLoginAt = new Date().toISOString();
    },

    /** Test-only: verify a stored hash the way the service does. */
    async passwordMatches(email, password) {
      const hash = await repository.getPasswordHash(email);
      return hash ? verifyPassword(password, hash) : false;
    },
  };

  return repository;
}

/**
 * Signs a token the way the API does. `ver` is optional so tests can also mint the
 * legacy (pre-BC) shape, which has no revocation counter.
 */
export async function signTestToken({
  role = ROLES.ADMIN,
  id = 'test-user',
  name = 'Test User',
  email = 'test@chuka.ac.ke',
  ver,
  expiresIn = '60m',
  secret = TEST_JWT_SECRET,
  issuer = TEST_ISSUER,
  audience = TEST_AUDIENCE,
} = {}) {
  const claims = { role, name, email };
  if (ver !== undefined) claims.ver = ver;

  return new SignJWT(claims)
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
