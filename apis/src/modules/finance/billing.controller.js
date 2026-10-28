import { sendSuccess } from '../../shared/responses/respond.js';

export function createBillingController({ service }) {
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
    async generateInvoice(req, res) {
      const result = await service.generateInvoice(req.validated.body);
      return respond(res, result, 'Invoice generated successfully', 201);
    },

    async createCreditMemo(req, res) {
      const result = await service.createCreditMemo(req.validated.body);
      return respond(res, result, 'Credit memo created successfully', 201);
    },
  };
}
