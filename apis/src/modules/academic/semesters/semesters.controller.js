import { sendCollection, sendSuccess } from '../../../shared/responses/respond.js';

export function createSemestersController({ service }) {
  return {
    async list(req, res) {
      const { items, page } = await service.list(req.validated.query);

      return sendCollection(res, { items, page, message: 'Semesters retrieved successfully' });
    },

    async getByCode(req, res) {
      const semester = await service.getByCode(req.validated.params.code);

      return sendSuccess(res, { data: semester, message: 'Semester retrieved successfully' });
    },
  };
}
