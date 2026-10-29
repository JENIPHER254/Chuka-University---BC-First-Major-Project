import { z } from 'zod';
import { intParam, textParam } from '../../../shared/utils/query-params.js';

export const listCashReceiptJournalsQuerySchema = z.strictObject({
  applicationNo: textParam(20).optional(),
  paymentCode: textParam(50).optional(),
  top: intParam(1, 100, 50),
  skip: intParam(0, 100_000, 0),
});
