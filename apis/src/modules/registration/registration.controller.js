import { sendSuccess } from '../../shared/responses/respond.js';

export function createRegistrationController({ service }) {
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
      const result = await service.createSemesterRegistration(req.validated.body);
      return respond(res, result, 'Semester registration created successfully', 201);
    },

    async registerUnit(req, res) {
      const result = await service.registerUnit({
        registrationNo: req.validated.params.registrationNo,
        ...req.validated.body,
      });
      return respond(res, result, 'Unit registered successfully');
    },

    async commit(req, res) {
      const result = await service.commit(req.validated.params.registrationNo);
      return respond(res, result, 'Registration committed successfully');
    },

    async listUnits(req, res) {
      const result = await service.listUnits({
        registrationNo: req.validated.params.registrationNo,
      });
      return respond(res, result, 'Registered units retrieved successfully');
    },

    async listForStudent(req, res) {
      const result = await service.listForStudent(req.validated.params.no);
      return respond(res, result, 'Registrations retrieved successfully');
    },
  };
}
