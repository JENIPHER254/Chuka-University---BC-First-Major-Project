import { sendCollection, sendSuccess } from '../../../shared/responses/respond.js';
import { validatedInput } from '../../../shared/utils/validated-input.js';

export function createAcademicYearsController({ service }) {
  return {
    async list(req, res) {
      const { items, page } = await service.list(validatedInput(req));

      return sendCollection(res, {
        items,
        page,
        message: 'Academic years retrieved successfully',
      });
    },

    async getByCode(req, res) {
      const academicYear = await service.getByCode(validatedInput(req).code);

      return sendSuccess(res, { data: academicYear, message: 'Academic year retrieved successfully' });
    },

    async create(req, res) {
      const academicYear = await service.create(req.validated.body);

      return sendSuccess(res, {
        data: academicYear,
        message: 'Academic year created successfully',
        status: 201,
      });
    },

    async update(req, res) {
      const { code } = req.validated.params;
      const academicYear = await service.update(code, req.validated.body);
      return sendSuccess(res, { data: academicYear, message: 'Academic year updated successfully' });
    },

    async delete(req, res) {
      const { code } = req.validated.params;
      await service.delete(code);
      return sendSuccess(res, { message: 'Academic year deleted successfully' });
    },
  };
}
