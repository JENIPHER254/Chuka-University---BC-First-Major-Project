import { sendCollection, sendSuccess } from '../../../shared/responses/respond.js';
import { validatedInput } from '../../../shared/utils/validated-input.js';

/**
 * Programmes controller: HTTP in, HTTP out.
 *
 * It reads only validated input (never the raw query/body), calls one service
 * method, and shapes the response. It contains no Business Central field names,
 * no OData and no business rules — those live in the mapper and the service.
 *
 * `validatedInput` is what lets one handler answer both `GET /programmes?…` and
 * `POST /programmes/list` with the same logic.
 */
export function createProgrammesController({ service }) {
  return {
    async list(req, res) {
      const { items, page } = await service.list(validatedInput(req));

      return sendCollection(res, {
        items,
        page,
        message: 'Programmes retrieved successfully',
      });
    },

    async getByCode(req, res) {
      const programme = await service.getByCode(validatedInput(req).code);

      return sendSuccess(res, {
        data: programme,
        message: 'Programme retrieved successfully',
      });
    },

    /** 201 with the record Business Central stored — never an echo of the request. */
    async create(req, res) {
      const programme = await service.create(req.validated.body);

      return sendSuccess(res, {
        data: programme,
        message: 'Programme created successfully',
        status: 201,
      });
    },

    async update(req, res) {
      const { code } = req.validated.params;
      const programme = await service.update(code, req.validated.body);
      return sendSuccess(res, { data: programme, message: 'Programme updated successfully' });
    },

    async delete(req, res) {
      const { code } = req.validated.params;
      await service.delete(code);
      return sendSuccess(res, { message: 'Programme deleted successfully' });
    },
  };
}
