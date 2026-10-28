import { sendCollection, sendSuccess } from '../../shared/responses/respond.js';
import { validatedInput } from '../../shared/utils/validated-input.js';

export function createChargesController({ service }) {
  return {
    async list(req, res) {
      const { items, page } = await service.list(validatedInput(req));

      return sendCollection(res, { items, page, message: 'Charges retrieved successfully' });
    },

    async getByCode(req, res) {
      const charge = await service.getByCode(validatedInput(req).chargeCode);

      return sendSuccess(res, { data: charge, message: 'Charge retrieved successfully' });
    },
  };
}
