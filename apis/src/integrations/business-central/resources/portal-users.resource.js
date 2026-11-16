import { NotFoundError } from '../../../shared/errors/app-error.js';

/**
 * Portal accounts — AL API page 50179 (`portalUsers`, key `Email`) plus the
 * privileged actions on codeunit 50122.
 *
 * Why two surfaces: the page is a normal read (and, being an API page, cannot
 * write); the codeunit is the only write path, and its `GetPasswordHash` is the
 * only operation that returns credential material. Keeping the hash out of the
 * page means a generic "list users" read can never carry it.
 *
 * @param {object} options
 * @param {ReturnType<import('../bc.client.js').createBcClient>} options.bc
 * @param {string} options.portalService published web service for codeunit 50122
 */
export function createPortalUsersResource({ bc, portalService }) {
  const ENTITY_SET = 'portalUsers';

  const action = (procedure, payload) =>
    bc.postActionFor(portalService, procedure, payload);

  return {
    /** Ordered by email so BC paging is stable. */
    async list({ filter, top, skip, orderBy = 'email' } = {}) {
      const query = { $orderby: orderBy, $top: top };
      if (skip) query.$skip = skip;
      if (filter) query.$filter = filter;

      return bc.getAll(ENTITY_SET, { query });
    },

    /** Throws NotFoundError (mapped from BC 404) when the account does not exist. */
    async getByEmail(email) {
      return bc.getOne(ENTITY_SET, email);
    },

    /** Returns the created account's GUID. No password is accepted here. */
    async create(payload) {
      const { value } = await action('CreatePortalUser', {
        payloadJson: JSON.stringify(payload),
      });
      return value;
    },

    /** Applies a complete payload to the account currently known as `currentEmail`. */
    async update(currentEmail, payload) {
      await action('UpdatePortalUser', {
        currentEmail,
        payloadJson: JSON.stringify(payload),
      });
    },

    async setPassword(email, passwordHash) {
      await action('SetPasswordCredential', { email, passwordHash });
    },

    /** Ends every token for the account; returns the new version or -1. */
    async bumpTokenVersion(email) {
      const { value } = await action('BumpTokenVersion', { email });
      return value;
    },

    /** The stored scrypt hash, or '' when the account does not exist. */
    async getPasswordHash(email) {
      const { value } = await action('GetPasswordHash', { email });
      return typeof value === 'string' ? value : '';
    },

    async touchLastLogin(email) {
      await action('TouchLastLogin', { email });
    },

    isNotFound(error) {
      return error instanceof NotFoundError;
    },
  };
}
