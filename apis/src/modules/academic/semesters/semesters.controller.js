import { sendCollection, sendSuccess } from '../../../shared/responses/respond.js';
import { validatedInput } from '../../../shared/utils/validated-input.js';

export function createSemestersController({ service }) {
  return {
    async list(req, res) {
      const { items, page } = await service.list(validatedInput(req));

      return sendCollection(res, { items, page, message: 'Semesters retrieved successfully' });
    },

    async getByCode(req, res) {
      const semester = await service.getByCode(validatedInput(req).code);

      return sendSuccess(res, { data: semester, message: 'Semester retrieved successfully' });
    },

    async create(req, res) {
      const semester = await service.create(req.validated.body);

      return sendSuccess(res, {
        data: semester,
        message: 'Semester created successfully',
        status: 201,
      });
    },

    async update(req, res) {
      const { code } = req.validated.params;
      const semester = await service.update(code, req.validated.body);
      return sendSuccess(res, { data: semester, message: 'Semester updated successfully' });
    },

    async delete(req, res) {
      const { code } = req.validated.params;
      await service.delete(code);
      return sendSuccess(res, { message: 'Semester deleted successfully' });
    },
  };
}
