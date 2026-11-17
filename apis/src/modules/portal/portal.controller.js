import { sendSuccess } from '../../shared/responses/respond.js';

export function createPortalController({ service }) {
  return {
    /** The signed-in student's own overview; the account email scopes every read. */
    async me(req, res) {
      const { warnings = [], ...data } = await service.me(req.user);

      return sendSuccess(res, {
        data,
        ...(warnings.length > 0 ? { meta: { warnings } } : {}),
        message: 'Portal overview retrieved successfully',
      });
    },
  };
}
