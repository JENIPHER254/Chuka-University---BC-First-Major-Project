import { z } from 'zod';

const booleanParam = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1');

/**
 * No single-record route: `invoiceLinks` has a composite key (student, charge,
 * semester, invoice), so a record is addressed by filtering a list. That is also
 * how billing screens actually query it.
 */
export const listInvoiceLinksQuerySchema = z.strictObject({
  studentNo: z.string().trim().min(1).max(20).optional(),
  semesterCode: z.string().trim().min(1).max(20).optional(),
  invoiceNo: z.string().trim().min(1).max(20).optional(),
  chargeCode: z.string().trim().min(1).max(20).optional(),
  credited: booleanParam.optional(),
  top: z.coerce.number().int().min(1).max(100).default(50),
  skip: z.coerce.number().int().min(0).max(100_000).default(0),
});
