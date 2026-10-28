import { Router } from 'express';
import { validateRequest } from '../../middleware/validateRequest.js';
import { authorize } from '../../middleware/authorize.js';
import { ROLES } from '../../shared/constants/roles.js';
import { createFinanceResource } from '../../integrations/business-central/resources/finance.resource.js';
import { createBillingController } from './billing.controller.js';
import { createBillingService } from './billing.service.js';
import { createCreditMemoBodySchema, generateInvoiceBodySchema } from './billing.validation.js';

/**
 * Billing routes. Finance Officer (and Admin) only — generating an invoice or a
 * credit memo is a financial act, and the generated document still needs a human
 * to post it in Business Central.
 */
export function createBillingRouter({ bc }) {
  const router = Router();
  const controller = createBillingController({
    service: createBillingService({
      bc,
      financeResource: createFinanceResource({ bc }),
    }),
  });

  const writes = [ROLES.FINANCE, ROLES.ADMIN];

  router.post(
    '/invoices',
    authorize(...writes),
    validateRequest({ body: generateInvoiceBodySchema }),
    controller.generateInvoice,
  );

  router.post(
    '/credit-memos',
    authorize(...writes),
    validateRequest({ body: createCreditMemoBodySchema }),
    controller.createCreditMemo,
  );

  return router;
}
