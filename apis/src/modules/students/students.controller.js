import { sendCollection, sendSuccess } from '../../shared/responses/respond.js';
import { validatedInput } from '../../shared/utils/validated-input.js';

export function createStudentsController({ service }) {
  return {
    async list(req, res) {
      const { items, page, warnings } = await service.list(validatedInput(req));

      return sendCollection(res, {
        items,
        page,
        warnings,
        message: 'Students retrieved successfully',
      });
    },

    /** Every student, without paging. The page meta says whether the cap was hit. */
    async listAll(req, res) {
      const { items, count, warnings, truncated } = await service.listAll(validatedInput(req));

      return sendCollection(res, {
        items,
        page: { count, truncated },
        warnings,
        message: 'All students retrieved successfully',
      });
    },

    async getByNo(req, res) {
      const { student, warnings } = await service.getByNo(validatedInput(req).no);

      return sendSuccess(res, {
        data: student,
        ...(warnings?.length ? { meta: { warnings } } : {}),
        message: 'Student retrieved successfully',
      });
    },

    /** A student's own record; the account's Customer No. decides which one. */
    async me(req, res) {
      const { student, warnings } = await service.getForAccount(req.user.customerNo);

      return sendSuccess(res, {
        data: student,
        ...(warnings?.length ? { meta: { warnings } } : {}),
        message: 'Your student record was retrieved successfully',
      });
    },
  };
}
