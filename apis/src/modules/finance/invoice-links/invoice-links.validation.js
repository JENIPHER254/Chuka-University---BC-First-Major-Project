import { z } from 'zod';
import { booleanParam, intParam, textParam } from '../../../shared/utils/query-params.js';

/**
 * No single-record route: `invoiceLinks` has a composite key (student, charge,
 * semester, invoice), so a record is addressed by filtering a list. That is also
 * how billing screens actually query it.
 */
export const listInvoiceLinksBodySchema = z.strictObject({
  studentNo: z.string().trim().min(1).max(20).optional(),
  semesterCode: z.string().trim().min(1).max(20).optional(),
  invoiceNo: z.string().trim().min(1).max(20).optional(),
  chargeCode: z.string().trim().min(1).max(20).optional(),
  credited: z.boolean().optional(),
  top: z.number().int().min(1).max(100).default(50),
  skip: z.number().int().min(0).max(100_000).default(0),
});

/** GET twin of `listInvoiceLinksBodySchema` (see shared/utils/query-params.js). */
export const listInvoiceLinksQuerySchema = z.strictObject({
  studentNo: textParam(20).optional(),
  semesterCode: textParam(20).optional(),
  invoiceNo: textParam(20).optional(),
  chargeCode: textParam(20).optional(),
  credited: booleanParam.optional(),
  top: intParam(1, 100, 50),
  skip: intParam(0, 100_000, 0),
});
