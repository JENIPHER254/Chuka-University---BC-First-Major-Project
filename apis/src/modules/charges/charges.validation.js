import { z } from 'zod';
import { booleanParam, intParam, textParam } from '../../shared/utils/query-params.js';

export const listChargesBodySchema = z.strictObject({
  programmeCode: z.string().trim().min(1).max(20).optional(),
  semesterCode: z.string().trim().min(1).max(20).optional(),
  // Stage is an ordinal starting at 1 in AL; 0 is the "any stage" scope value and
  // is legitimate to filter on.
  stage: z.number().int().min(0).max(20).optional(),
  mandatory: z.boolean().optional(),
  top: z.number().int().min(1).max(100).default(50),
  skip: z.number().int().min(0).max(100_000).default(0),
});

export const chargeCodeBodySchema = z.strictObject({
  chargeCode: z.string().trim().min(1).max(20),
});

/**
 * GET twin of `listChargesBodySchema` (see shared/utils/query-params.js).
 * `stage=0` remains a meaningful scope value, not "absent".
 */
export const listChargesQuerySchema = z.strictObject({
  programmeCode: textParam(20).optional(),
  semesterCode: textParam(20).optional(),
  stage: intParam(0, 20).optional(),
  mandatory: booleanParam.optional(),
  top: intParam(1, 100, 50),
  skip: intParam(0, 100_000, 0),
});
