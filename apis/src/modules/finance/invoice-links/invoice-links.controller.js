import { sendCollection } from '../../../shared/responses/respond.js';

export function createInvoiceLinksController({ service }) {
  return {
    async list(req, res) {
      const { items, page } = await service.list(req.validated.query);

      return sendCollection(res, {
        items,
        page,
        message: 'Invoice links retrieved successfully',
      });
    },
  };
}
