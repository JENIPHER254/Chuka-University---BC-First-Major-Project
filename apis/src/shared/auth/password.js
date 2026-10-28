import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

/**
 * Password hashing with Node's built-in scrypt — no native dependency to build
 * or ship, and a deliberately slow KDF rather than a raw hash.
 *
 * Format: `scrypt$N$r$p$saltBase64$keyBase64`, so parameters travel with the hash
 * and can be raised later without invalidating existing users.
 */
const scryptAsync = promisify(scrypt);

const PARAMS = { N: 16384, r: 8, p: 1, keylen: 64 };
// N=16384, r=8 needs ~16 MB; the default 32 MB maxmem is enough, but the explicit
// value keeps the cost stable if defaults change.
const MAX_MEM = 64 * 1024 * 1024;

export async function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    throw new Error('Password must be at least 8 characters');
  }

  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, PARAMS.keylen, {
    N: PARAMS.N,
    r: PARAMS.r,
    p: PARAMS.p,
    maxmem: MAX_MEM,
  });

  return [
    'scrypt',
    PARAMS.N,
    PARAMS.r,
    PARAMS.p,
    salt.toString('base64'),
    key.toString('base64'),
  ].join('$');
}

/**
 * Constant-time verification. Returns false (never throws) for a malformed or
 * missing hash so a corrupt user row cannot crash login for everyone.
 */
export async function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string') return false;

  const parts = storedHash.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;

  const [, n, r, p, saltB64, keyB64] = parts;
  const expected = Buffer.from(keyB64, 'base64');
  if (expected.length === 0) return false;

  const key = await scryptAsync(password, Buffer.from(saltB64, 'base64'), expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    maxmem: MAX_MEM,
  });

  return key.length === expected.length && timingSafeEqual(key, expected);
}

/**
 * A hash of a random unknown password, verified against when the email does not
 * exist. Without it, a missing user returns noticeably faster than a wrong
 * password, which leaks which staff emails have accounts.
 */
let decoyHashPromise;

export async function verifyAgainstDecoy(password) {
  decoyHashPromise ??= hashPassword(randomBytes(24).toString('hex'));
  await verifyPassword(password, await decoyHashPromise);
  return false;
}
