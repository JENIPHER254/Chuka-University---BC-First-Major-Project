import { Router } from 'express';
import { validateRequest } from '../../../middleware/validateRequest.js';
import { authorize } from '../../../middleware/authorize.js';
import { ROLES } from '../../../shared/constants/roles.js';
import { createInvoiceLinksController } from './invoice-links.controller.js';
import { createInvoiceLinksService } from './invoice-links.service.js';
import { listInvoiceLinksQuerySchema } from './invoice-links.validation.js';

/**
 * Billing references, read-only.
 *
 * Balances and payment state are NOT derived here: "how much is still owed" needs
 * the standard customer ledger, which is not part of the AL extension and whose
 * availability on the instance is still unverified (see docs/business-central-connection.md).
 * Returning an invoice amount and calling it an outstanding balance would be wrong.
 */
export function createInvoiceLinksRouter({ finance }) {
  const router = Router();
  const controller = createInvoiceLinksController({
    service: createInvoiceLinksService({ resource: finance }),
  });

  router.get(
    '/',
    authorize(ROLES.FINANCE, ROLES.REGISTRAR, ROLES.ADMIN),
    validateRequest({ query: listInvoiceLinksQuerySchema }),
    controller.list,
  );

  return router;
}
