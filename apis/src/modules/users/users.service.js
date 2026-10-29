import { allOf, contains, equals } from '../../shared/utils/odata.js';
import { NotFoundError } from '../../shared/errors/app-error.js';
import { buildPage } from '../../shared/utils/page.js';
import { hashPassword } from '../../shared/auth/password.js';
import { TEMPORARY_PASSWORD } from '../../shared/auth/temporary-password.js';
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
    // Older deployments could contain a malformed singleton row with no email.
    // Exclude it from collection results so one bad record cannot take down the
    // entire User Management screen; direct account reads remain strict.
    "email ne ''",
    role ? equals('role', role) : undefined,
    active !== undefined ? equals('active', active) : undefined,
    // The screen's search box matches name or email.
    search ? `(${contains('name', search)} or ${contains('email', search)})` : undefined,
  );
}

export function createUsersService({ userRepository, logger }) {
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

    /**
     * Creates a portal account with the administrator-issued temporary password.
     *
     * The account is created first (BC refuses duplicates and unknown roles), then its
     * credential is set to a scrypt hash of the temporary password. Nothing is emailed:
     * the administrator passes the sign-in details to the user out of band. The
     * password is never returned to the admin screen and never logged. The login flow
     * recognises the temporary password and restricts the account to changing it before
     * anything else.
     */
    async create(payload) {
      const created = await userRepository.create(payload);

      await userRepository.setPassword(
        created.email,
        await hashPassword(TEMPORARY_PASSWORD),
      );

      logger?.info('portal user created with the temporary initial password', {
        userId: created.id,
        role: created.role,
      });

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
