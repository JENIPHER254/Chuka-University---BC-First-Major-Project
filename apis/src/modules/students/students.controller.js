import { sendCollection, sendSuccess } from '../../shared/responses/respond.js';

export function createStudentsController({ service }) {
  return {
    async list(req, res) {
      const { items, page } = await service.list(req.validated.query);

      return sendCollection(res, { items, page, message: 'Students retrieved successfully' });
    },

    async getByNo(req, res) {
      const student = await service.getByNo(req.validated.params.no);

      return sendSuccess(res, { data: student, message: 'Student retrieved successfully' });
    },
  };
}
