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

/**
 * Create schema for AL API page 50186 (`unit`, key `code`).
 *
 * `creditHours` is an AL Decimal, so fractional credit (1.5) is accepted — the
 * read mapper refuses to round it and this schema must not either. `code` is
 * capped at the page's 10 characters.
 */
export const createUnitBodySchema = z.strictObject({
  code: z.string().trim().min(1).max(10),
  name: z.string().trim().max(100).optional(),
  creditHours: z.number().min(0).max(100).optional(),
  blocked: z.boolean().optional(),
});

export const updateUnitBodySchema = z.strictObject({
  name: z.string().trim().max(100).optional(),
  creditHours: z.number().min(0).max(100).optional(),
  blocked: z.boolean().optional(),
}).refine((body) => Object.keys(body).length > 0, {
  message: 'Give at least one field to update',
});

/** GET twin of `listUnitsBodySchema` (see shared/utils/query-params.js). */
export const listUnitsQuerySchema = z.strictObject({
  blocked: booleanParam.optional(),
  search: textParam(100).optional(),
  top: intParam(1, 100, 50),
  skip: intParam(0, 100_000, 0),
});
