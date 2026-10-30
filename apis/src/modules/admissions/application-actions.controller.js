import { sendSuccess } from '../../shared/responses/respond.js';

/**
 * HTTP shape for the application write operations.
 *
 * 201 for a created application, 200 for state transitions. Warnings from the
 * service (e.g. a read-back that failed after a successful action) are returned in
 * `meta.warnings` so the frontend can show "saved, reload to see details" instead
 * of a false failure.
 */
export function createApplicationActionsController({ service }) {
  function respond(res, payload, message, status = 200) {
    const { warnings = [], ...data } = payload;
    return sendSuccess(res, {
      data,
      message,
      status,
      meta: warnings.length > 0 ? { warnings } : undefined,
    });
  }

  return {
    async create(req, res) {
      const result = await service.create(req.validated.body);
      return respond(res, result, 'Application created successfully', 201);
    },

    async submit(req, res) {
      const result = await service.submit(req.validated.body.applicationNo);
      return respond(res, result, 'Application submitted successfully');
    },

    async confirmPayment(req, res) {
      const result = await service.confirmPayment(req.validated.body);
      return respond(res, result, 'Application payment confirmed successfully');
    },

    async hodDecision(req, res) {
      // The body carries applicationNo, decision and comments; the stage is fixed
      // by the route so a caller cannot record another approver's decision.
      const result = await service.decide({ stage: 'hod', ...req.validated.body });
      return respond(res, result, `HOD decision recorded successfully`);
    },

    async deanDecision(req, res) {
      const result = await service.decide({ stage: 'dean', ...req.validated.body });
      return respond(res, result, 'Dean decision recorded successfully');
    },

    async issueAdmissionLetter(req, res) {
      const result = await service.issueAdmissionLetter(req.validated.body.applicationNo);
      return respond(res, result, 'Admission letter issued successfully');
    },

    async signAdmissionLetter(req, res) {
      const result = await service.signAdmissionLetter(req.validated.body.applicationNo);
      return respond(res, result, 'Admission letter signed successfully');
    },

    async studentNo(req, res) {
      const result = await service.studentNoForApplication(req.validated.body.applicationNo);
      return respond(res, result, 'Admission number retrieved successfully');
    },
  };
}
