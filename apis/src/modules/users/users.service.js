import { allOf, contains, equals } from '../../shared/utils/odata.js';
import { NotFoundError } from '../../shared/errors/app-error.js';
import { buildPage } from '../../shared/utils/page.js';
import { toUser, toUserList } from './users.mapper.js';

/**
 * Portal account management.
 *
 * Every read and write goes to Business Central through the repository: the API
 * keeps no account copy, so there is nothing that can drift and nothing to fall
 * back to when BC is down. A create that BC rejected is reported as a failure —
 * never as a local success.
 */

export function buildUserFilter({ role, active, search }) {
  return allOf(
    role ? equals('role', role) : undefined,
    active !== undefined ? equals('active', active) : undefined,
    // The screen's search box matches name or email.
    search ? `(${contains('name', search)} or ${contains('email', search)})` : undefined,
  );
}

export function createUsersService({ userRepository }) {
  return {
    async list(query) {
      const { items, truncated, pages } = await userRepository.list({
        filter: buildUserFilter(query),
        top: query.top,
        skip: query.skip,
      });

      const users = toUserList(items);

      return {
        items: users,
        page: buildPage({
          top: query.top,
          skip: query.skip,
          returned: users.length,
          truncated,
          bcPages: pages,
        }),
      };
    },

    async get(email) {
      const user = await userRepository.findByEmail(email);
      if (!user) throw new NotFoundError(`No portal account exists for ${email}`);
      return toUser(user);
    },

    async create(payload) {
      // AL refuses a duplicate email and an unknown role; both surface as the
      // validation error BC raised. Nothing is invented here.
      const created = await userRepository.create(payload);
      return toUser(created);
    },

    async update(email, patch) {
      // Merged in the repository against the stored record, so a partial patch
      // cannot blank fields the screen did not send.
      const updated = await userRepository.update(email, patch);
      if (!updated) throw new NotFoundError(`No portal account exists for ${email}`);
      return toUser(updated);
    },

    /** Used by the mail-free reset flow to describe the account without exposing it. */
    async exists(email) {
      return Boolean(await userRepository.findByEmail(email));
    },

    /** Exposed for the /students/me route: the customer behind a student account. */
    async customerNoFor(email) {
      const user = await userRepository.findByEmail(email);
      return user?.customerNo ?? null;
    },
  };
}
