import { sendCollection, sendSuccess } from '../../shared/responses/respond.js';
import { validatedInput } from '../../shared/utils/validated-input.js';

export function createApplicationsController({ service }) {
  return {
    async list(req, res) {
      const { items, page } = await service.list(validatedInput(req));

      return sendCollection(res, { items, page, message: 'Applications retrieved successfully' });
    },

    async getByApplicationNo(req, res) {
      const application = await service.getByApplicationNo(
        validatedInput(req).applicationNo,
      );

      return sendSuccess(res, { data: application, message: 'Application retrieved successfully' });
    },
  };
}
