import { sendCollection } from '../../../shared/responses/respond.js';
import { validatedInput } from '../../../shared/utils/validated-input.js';

export function createCashReceiptJournalsController({ service }) {
  return {
    async list(req, res) {
      const { items, page } = await service.list(validatedInput(req));
      return sendCollection(res, { items, page, message: 'Cash receipt journal lines retrieved successfully' });
    },
  };
}
