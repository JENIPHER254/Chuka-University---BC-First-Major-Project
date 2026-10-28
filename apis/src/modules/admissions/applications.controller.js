import { sendCollection, sendSuccess } from '../../shared/responses/respond.js';

export function createApplicationsController({ service }) {
  return {
    async list(req, res) {
      const { items, page } = await service.list(req.validated.query);

      return sendCollection(res, { items, page, message: 'Applications retrieved successfully' });
    },

    async getByApplicationNo(req, res) {
      const application = await service.getByApplicationNo(req.validated.params.applicationNo);

      return sendSuccess(res, { data: application, message: 'Application retrieved successfully' });
    },
  };
}
