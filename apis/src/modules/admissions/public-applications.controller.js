import { sendCollection, sendSuccess } from '../../shared/responses/respond.js';

/**
 * Public registration HTTP shape.
 *
 * Anonymous by design — a prospective student has no account yet. This is the one
 * place personal data enters Business Central without a token, so the route (not the
 * controller) carries the rate limit and the validation is strict.
 */
export function createPublicApplicationsController({ service }) {
  return {
    async programmes(req, res) {
      const { items, truncated } = await service.listProgrammes();

      return sendCollection(res, {
        items,
        message: 'Open programmes retrieved successfully',
        warnings: truncated
          ? [{ code: 'TRUNCATED', message: 'Only the first 100 programmes are listed.' }]
          : undefined,
      });
    },

    async academicYears(req, res) {
      const { items, truncated } = await service.listAcademicYears();

      return sendCollection(res, {
        items,
        message: 'Academic years retrieved successfully',
        warnings: truncated
          ? [{ code: 'TRUNCATED', message: 'Only the first 100 academic years are listed.' }]
          : undefined,
      });
    },

    async apply(req, res) {
      const result = await service.apply(req.validated.body);
      const { warnings = [], ...data } = result;

      return sendSuccess(res, {
        data,
        status: 201,
        message: `Application ${data.applicationNo} received. It is pending fee payment and admissions review.`,
        meta: warnings.length > 0 ? { warnings } : undefined,
      });
    },
  };
}
