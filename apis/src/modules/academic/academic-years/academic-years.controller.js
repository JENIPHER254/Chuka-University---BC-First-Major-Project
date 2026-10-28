import { sendCollection, sendSuccess } from '../../../shared/responses/respond.js';

export function createAcademicYearsController({ service }) {
  return {
    async list(req, res) {
      const { items, page } = await service.list(req.validated.query);

      return sendCollection(res, {
        items,
        page,
        message: 'Academic years retrieved successfully',
      });
    },

    async getByCode(req, res) {
      const academicYear = await service.getByCode(req.validated.params.code);

      return sendSuccess(res, { data: academicYear, message: 'Academic year retrieved successfully' });
    },
  };
}
