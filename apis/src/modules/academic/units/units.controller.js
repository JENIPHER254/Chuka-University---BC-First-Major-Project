import { sendCollection, sendSuccess } from '../../../shared/responses/respond.js';
import { validatedInput } from '../../../shared/utils/validated-input.js';

export function createUnitsController({ service }) {
  return {
    async list(req, res) {
      const { items, page } = await service.list(validatedInput(req));

      return sendCollection(res, { items, page, message: 'Units retrieved successfully' });
    },

    async getByCode(req, res) {
      const unit = await service.getByCode(validatedInput(req).code);

      return sendSuccess(res, { data: unit, message: 'Unit retrieved successfully' });
    },

    async create(req, res) {
      const unit = await service.create(req.validated.body);

      return sendSuccess(res, {
        data: unit,
        message: 'Unit created successfully',
        status: 201,
      });
    },

    async update(req, res) {
      const { code } = req.validated.params;
      const unit = await service.update(code, req.validated.body);
      return sendSuccess(res, { data: unit, message: 'Unit updated successfully' });
    },

    async delete(req, res) {
      const { code } = req.validated.params;
      await service.delete(code);
      return sendSuccess(res, { message: 'Unit deleted successfully' });
    },
  };
}
