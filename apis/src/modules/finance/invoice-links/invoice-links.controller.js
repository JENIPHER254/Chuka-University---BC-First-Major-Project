import { sendCollection } from '../../../shared/responses/respond.js';
import { validatedInput } from '../../../shared/utils/validated-input.js';

export function createInvoiceLinksController({ service }) {
  return {
    async list(req, res) {
      const { items, page } = await service.list(validatedInput(req));

      return sendCollection(res, {
        items,
        page,
        message: 'Invoice links retrieved successfully',
      });
    },
  };
}
