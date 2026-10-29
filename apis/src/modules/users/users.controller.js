import { sendCollection, sendSuccess } from '../../shared/responses/respond.js';

/**
 * User-management controller. Inputs come only from `req.validated`; the role
 * gate is on the route, so a controller never decides who may call it.
 */
export function createUsersController({ service }) {
  return {
    async list(req, res) {
      const { items, page } = await service.list(req.validated.query);

      return sendCollection(res, { items, page, message: 'Portal users retrieved successfully' });
    },

    async getByEmail(req, res) {
      const user = await service.get(req.validated.params.email);

      return sendSuccess(res, { data: user, message: 'Portal user retrieved successfully' });
    },

    async create(req, res) {
      const user = await service.create(req.validated.body);

      return sendSuccess(res, {
        data: user,
        status: 201,
        message:
          'Portal user created in Business Central. Give the user their email address and the temporary initial password.',
      });
    },

    async update(req, res) {
      const user = await service.update(req.validated.params.email, req.validated.body);

      return sendSuccess(res, { data: user, message: 'Portal user updated in Business Central' });
    },
  };
}
