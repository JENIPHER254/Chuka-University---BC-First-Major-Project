import { Router } from 'express';
import { authorize } from '../../../middleware/authorize.js';
import { validateRequest } from '../../../middleware/validateRequest.js';
import { ROLES } from '../../../shared/constants/roles.js';
import { createCashReceiptJournalsController } from './cash-receipt-journals.controller.js';
import { createCashReceiptJournalsService } from './cash-receipt-journals.service.js';
import { listCashReceiptJournalsQuerySchema } from './cash-receipt-journals.validation.js';

export function createCashReceiptJournalsRouter({ finance }) {
  const router = Router();
  const controller = createCashReceiptJournalsController({ service: createCashReceiptJournalsService({ resource: finance }) });
  router.get('/', authorize(ROLES.FINANCE, ROLES.REGISTRAR, ROLES.ADMIN, ROLES.VICE_CHANCELLOR), validateRequest({ query: listCashReceiptJournalsQuerySchema }), controller.list);
  return router;
}
