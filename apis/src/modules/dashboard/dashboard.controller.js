import { sendSuccess } from '../../shared/responses/respond.js';
import { validatedInput } from '../../shared/utils/validated-input.js';

export function createDashboardController({ service }) {
  return {
    async summary(req, res) {
      const data = await service.summary(validatedInput(req));

      return sendSuccess(res, { data, message: 'Dashboard summary retrieved successfully' });
    },
  };
}
