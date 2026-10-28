import { readFile, stat } from 'node:fs/promises';

/**
 * Identity store for portal users.
 *
 * This is the API's ONLY persistence, and it holds identity data only — never a
 * copy of any Business Central record. That boundary is deliberate: BC remains
 * the single source of truth for university data.
 *
 * Storage is a JSON file (`.auth/users.json`, git-ignored) written by
 * `scripts/create-user.js`. A file rather than a database because the staff list
 * is small, changes rarely, and the deployment target does not need another
 * service to run. The store re-reads on mtime change, so a new user can be added
 * without restarting the API.
 *
 * Shape:
 *   { "users": [ { "id", "email", "name", "role", "passwordHash", "active" } ] }
 */
export function createUserStore({ usersFile, logger }) {
  let cache = { mtimeMs: 0, users: [] };
  let warnedMissing = false;

  async function load() {
    let stats;
    try {
      stats = await stat(usersFile);
    } catch (error) {
      if (error.code === 'ENOENT') {
        if (!warnedMissing) {
          warnedMissing = true;
          logger.warn('no users file found — nobody can sign in', { usersFile });
        }
        return [];
      }
      throw error;
    }

    if (stats.mtimeMs === cache.mtimeMs) return cache.users;

    let parsed;
    try {
      parsed = JSON.parse(await readFile(usersFile, 'utf8'));
    } catch (error) {
      // A broken file must not authenticate anybody, and must be loud.
      logger.error('users file is not valid JSON — no user can sign in', { usersFile, err: error });
      cache = { mtimeMs: stats.mtimeMs, users: [] };
      return cache.users;
    }

    const users = Array.isArray(parsed?.users) ? parsed.users : [];
    cache = { mtimeMs: stats.mtimeMs, users };
    return users;
  }

  return {
    async findByEmail(email) {
      if (typeof email !== 'string') return undefined;
      const needle = email.trim().toLowerCase();
      const users = await load();
      return users.find((user) => String(user.email ?? '').toLowerCase() === needle);
    },

    /** Used by the create-user script; the server itself only reads. */
    async list() {
      return load();
    },
  };
}
