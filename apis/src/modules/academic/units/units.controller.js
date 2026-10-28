import { sendCollection, sendSuccess } from '../../../shared/responses/respond.js';

export function createUnitsController({ service }) {
  return {
    async list(req, res) {
      const { items, page } = await service.list(req.validated.query);

      return sendCollection(res, { items, page, message: 'Units retrieved successfully' });
    },

    async getByCode(req, res) {
      const unit = await service.getByCode(req.validated.params.code);

      return sendSuccess(res, { data: unit, message: 'Unit retrieved successfully' });
    },
  };
}
