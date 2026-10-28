import { sendCollection, sendSuccess } from '../../../shared/responses/respond.js';

/**
 * Programmes controller: HTTP in, HTTP out.
 *
 * It reads only `req.validated` (never the raw query/body), calls one service
 * method, and shapes the response. It contains no Business Central field names,
 * no OData and no business rules — those live in the mapper and the service.
 */
export function createProgrammesController({ service }) {
  return {
    async list(req, res) {
      const { items, page } = await service.list(req.validated.query);

      return sendCollection(res, {
        items,
        page,
        message: 'Programmes retrieved successfully',
      });
    },

    async getByCode(req, res) {
      const programme = await service.getByCode(req.validated.params.code);

      return sendSuccess(res, {
        data: programme,
        message: 'Programme retrieved successfully',
      });
    },
  };
}
