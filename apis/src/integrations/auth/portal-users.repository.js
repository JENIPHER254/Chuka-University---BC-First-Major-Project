import { NotFoundError } from '../../shared/errors/app-error.js';

/**
 * The API's account repository: portal accounts live in Business Central
 * (table 50176 "CHU Portal User"), reached through AL API page 50179 and codeunit
 * 50161.
 *
 * There is no file, no in-memory cache and no seed fallback. That is the point:
 * if Business Central is unavailable, authentication fails with the BC error
 * instead of quietly succeeding against a stale local copy of the accounts.
 *
 * @param {object} options
 * @param {object} options.resource `createPortalUsersResource(...)`
 * @param {object} options.logger
 */
export function createPortalUserRepository({ resource, logger }) {
  /**
   * Normalises one BC record. A record without an email or a role is a contract
   * error, not a user we can guess at.
   */
  function toUser(record) {
    if (!record || typeof record !== 'object') {
      throw new Error('Business Central returned an empty portal user record');
    }

    const email = typeof record.email === 'string' ? record.email.trim().toLowerCase() : '';
    const role = typeof record.role === 'string' ? record.role.trim() : '';

    if (!email || !role) {
      throw new Error('Business Central returned a portal user record without an email or role');
    }

    const version = Number(record.tokenVersion ?? 0);

    return {
      id: typeof record.id === 'string' ? record.id : '',
      email,
      name: typeof record.name === 'string' ? record.name : '',
      role,
      department: typeof record.department === 'string' ? record.department : '',
      faculty: typeof record.faculty === 'string' ? record.faculty : '',
      phoneNo: typeof record.phoneNo === 'string' ? record.phoneNo : '',
      customerNo: typeof record.customerNo === 'string' && record.customerNo !== '' ? record.customerNo : null,
      active: record.active !== false,
      tokenVersion: Number.isFinite(version) ? version : 0,
      passwordChangedAt: record.passwordChangedAt ?? null,
      lastLoginAt: record.lastLoginAt ?? null,
      createdAt: record.createdAt ?? null,
    };
  }

  async function findOrUndefined(promise) {
    try {
      return toUser(await promise);
    } catch (error) {
      // A missing account is a normal outcome (wrong email, deleted user); any
      // other failure must surface, because "unknown user" and "BC is down" are
      // very different answers.
      if (error instanceof NotFoundError) return undefined;
      throw error;
    }
  }

  return {
    /** Full account record, credential material excluded. */
    async findByEmail(email) {
      if (typeof email !== 'string' || email.trim() === '') return undefined;
      return findOrUndefined(resource.getByEmail(email.trim().toLowerCase()));
    },

    async list(options = {}) {
      const { items, truncated, pages } = await resource.list(options);
      return { items: items.map(toUser), truncated, pages };
    },

    /**
     * The stored scrypt hash for an account, or '' when there is none.
     *
     * Callers must never send this value to a client or log it; it exists so
     * `verifyPassword` can compare against it.
     */
    async getPasswordHash(email) {
      const hash = await resource.getPasswordHash(email);
      return typeof hash === 'string' ? hash : '';
    },

    /** Returns the stored account, freshly read after the write. */
    async create(payload) {
      const id = await resource.create(payload);
      const created = await findOrUndefined(resource.getByEmail(payload.email));
      return created ?? { ...payload, id: typeof id === 'string' ? id : '' };
    },

    /** Merges `patch` onto the stored record and writes the complete payload. */
    async update(email, patch) {
      const current = await findOrUndefined(resource.getByEmail(email));
      if (!current) throw new NotFoundError(`No portal account exists for ${email}`);

      const next = {
        email: patch.email ?? current.email,
        name: patch.name ?? current.name,
        role: patch.role ?? current.role,
        department: patch.department ?? current.department,
        faculty: patch.faculty ?? current.faculty,
        phoneNo: patch.phoneNo ?? current.phoneNo,
        customerNo: patch.customerNo ?? current.customerNo ?? '',
        active: patch.active ?? current.active,
      };

      await resource.update(current.email, next);
      return findOrUndefined(resource.getByEmail(next.email));
    },

    async setPassword(email, passwordHash) {
      await resource.setPassword(email, passwordHash);
    },

    /** Returns the new version, or -1 when the account is gone. */
    async bumpTokenVersion(email) {
      return resource.bumpTokenVersion(email);
    },

    /** Best-effort audit of a successful sign-in; never blocks the sign-in. */
    async touchLastLogin(email) {
      try {
        await resource.touchLastLogin(email);
      } catch (error) {
        logger.warn('could not record the last sign-in time', {
          email,
          code: error?.code ?? 'ERROR',
        });
      }
    },
  };
}
