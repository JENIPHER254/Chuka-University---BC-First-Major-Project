import { z } from 'zod';

const booleanParam = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1');

export const listChargesQuerySchema = z.strictObject({
  programmeCode: z.string().trim().min(1).max(20).optional(),
  semesterCode: z.string().trim().min(1).max(20).optional(),
  // Stage is an ordinal starting at 1 in AL; 0 is the "any stage" scope value and
  // is legitimate to filter on.
  stage: z.coerce.number().int().min(0).max(20).optional(),
  mandatory: booleanParam.optional(),
  top: z.coerce.number().int().min(1).max(100).default(50),
  skip: z.coerce.number().int().min(0).max(100_000).default(0),
});

export const chargeCodeParamSchema = z.object({
  chargeCode: z.string().trim().min(1).max(20),
});
