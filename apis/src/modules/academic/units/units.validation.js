import { z } from 'zod';
import { booleanParam, intParam, textParam } from '../../../shared/utils/query-params.js';

export const listUnitsBodySchema = z.strictObject({
  blocked: z.boolean().optional(),
  // Substring match on the unit name
  search: z.string().trim().min(1).max(100).optional(),
  top: z.number().int().min(1).max(100).default(50),
  skip: z.number().int().min(0).max(100_000).default(0),
});

export const unitCodeBodySchema = z.strictObject({
  code: z.string().trim().min(1).max(20),
});

/** GET twin of `listUnitsBodySchema` (see shared/utils/query-params.js). */
export const listUnitsQuerySchema = z.strictObject({
  blocked: booleanParam.optional(),
  search: textParam(100).optional(),
  top: intParam(1, 100, 50),
  skip: intParam(0, 100_000, 0),
});
