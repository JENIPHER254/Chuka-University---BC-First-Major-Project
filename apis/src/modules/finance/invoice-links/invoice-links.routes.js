import { Router } from 'express';
import { validateRequest } from '../../../middleware/validateRequest.js';
import { authorize } from '../../../middleware/authorize.js';
import { ROLES } from '../../../shared/constants/roles.js';
import { createInvoiceLinksController } from './invoice-links.controller.js';
import { createInvoiceLinksService } from './invoice-links.service.js';
import {
  listInvoiceLinksBodySchema,
  listInvoiceLinksQuerySchema,
} from './invoice-links.validation.js';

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

  // GET is the portal's read contract; the POST form is kept as an alias.
  // No single-record GET: the entity set has a composite key, so a record is
  // addressed by filtering the list — which is how billing screens query it.
  router.get(
    '/',
    authorize(ROLES.FINANCE, ROLES.REGISTRAR, ROLES.ADMIN, ROLES.VICE_CHANCELLOR),
    validateRequest({ query: listInvoiceLinksQuerySchema }),
    controller.list,
  );

  router.post(
    '/list',
    authorize(ROLES.FINANCE, ROLES.REGISTRAR, ROLES.ADMIN, ROLES.VICE_CHANCELLOR),
    validateRequest({ body: listInvoiceLinksBodySchema }),
    controller.list,
  );

  return router;
}
