import { z } from 'zod';
import { booleanParam, intParam, textParam } from '../../shared/utils/query-params.js';

export const listStudentsBodySchema = z.strictObject({
  programmeCode: z.string().trim().min(1).max(20).optional(),
  academicYearCode: z.string().trim().min(1).max(20).optional(),
  blocked: z.boolean().optional(),
  // Substring match on the surname
  search: z.string().trim().min(1).max(100).optional(),
  top: z.number().int().min(1).max(100).default(50),
  skip: z.number().int().min(0).max(100_000).default(0),
});

/** Admission numbers are the Customer No. too, so the key is a Code[20]. */
export const studentNoBodySchema = z.strictObject({
  no: z.string().trim().min(1).max(20),
});

/** GET twin of `listStudentsBodySchema` (see shared/utils/query-params.js). */
export const listStudentsQuerySchema = z.strictObject({
  programmeCode: textParam(20).optional(),
  academicYearCode: textParam(20).optional(),
  blocked: booleanParam.optional(),
  search: textParam(100).optional(),
  top: intParam(1, 100, 50),
  skip: intParam(0, 100_000, 0),
});
