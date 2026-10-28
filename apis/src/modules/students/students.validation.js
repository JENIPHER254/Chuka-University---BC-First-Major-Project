import { z } from 'zod';

const booleanParam = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1');

export const listStudentsQuerySchema = z.strictObject({
  programmeCode: z.string().trim().min(1).max(20).optional(),
  academicYearCode: z.string().trim().min(1).max(20).optional(),
  blocked: booleanParam.optional(),
  // Substring match on the surname
  search: z.string().trim().min(1).max(100).optional(),
  top: z.coerce.number().int().min(1).max(100).default(50),
  skip: z.coerce.number().int().min(0).max(100_000).default(0),
});

/** Admission numbers are the Customer No. too, so the key is a Code[20]. */
export const studentNoParamSchema = z.object({
  no: z.string().trim().min(1).max(20),
});
