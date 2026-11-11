import { z } from 'zod';
import { booleanParam, intParam, textParam } from '../../../shared/utils/query-params.js';

/**
 * Request schemas for the programmes module.
 *
 * Every operation takes a JSON body, so these are body schemas. They are strict:
 * an unexpected property is a client bug, and silently ignoring it hides that bug
 * (a caller filtering by `blocked: true` would otherwise get unblocked programmes
 * and never know why).
 *
 * Limits are deliberate, not cosmetic: `top` is capped so one request cannot ask
 * Business Central for the whole table, and `search` is capped so a filter string
 * cannot grow without bound.
 */

export const listProgrammesBodySchema = z.strictObject({
  blocked: z.boolean().optional(),
  // Enum "CHU Qualification Level" (50105): Certificate | Diploma | Degree | Masters | Doctorate
  qualificationLevel: z.string().trim().min(1).max(50).optional(),
  // Substring match on the programme name
  search: z.string().trim().min(1).max(100).optional(),
  top: z.number().int().min(1).max(100).default(50),
  skip: z.number().int().min(0).max(100_000).default(0),
});

export const programmeCodeBodySchema = z.strictObject({
  code: z.string().trim().min(1).max(20),
});

/**
 * Create schema for AL API page 50183 (`programme`, key `code`).
 *
 * `code` is capped at the page's real 10 characters, not the read schema's 20: a
 * longer code is rejected by Business Central, and a 400 here says why without a
 * round trip. Every other field is optional because AL owns its defaults —
 * omitting `blocked` or `upfrontPaymentPct` lets the AL setup decide, which is
 * not the same as sending 0.
 */
export const createProgrammeBodySchema = z.strictObject({
  code: z.string().trim().min(1).max(10),
  name: z.string().trim().max(100).optional(),
  // Enum "CHU Qualification Level" (50105), as the enum value name.
  qualificationLevel: z.string().trim().min(1).max(50).optional(),
  noOfStages: z.number().int().min(1).max(20).optional(),
  blocked: z.boolean().optional(),
  // Integer 0–100; 0 means "inherit the University Setup default".
  upfrontPaymentPct: z.number().int().min(0).max(100).optional(),
});

export const updateProgrammeBodySchema = z.strictObject({
  name: z.string().trim().max(100).optional(),
  qualificationLevel: z.string().trim().min(1).max(50).nullable().optional(),
  noOfStages: z.number().int().min(1).max(20).optional(),
  blocked: z.boolean().optional(),
  upfrontPaymentPct: z.number().int().min(0).max(100).optional(),
}).refine((body) => Object.keys(body).length > 0, {
  message: 'Give at least one field to update',
});

/**
 * GET twin of `listProgrammesBodySchema`: byte-for-byte the same fields, bounds
 * and defaults, with the number/boolean coercion a query string needs.
 *
 * The two schemas are kept side by side on purpose. A field added to one and not
 * the other is caught by the parity test in `tests/integration/get-reads.test.js`.
 */
export const listProgrammesQuerySchema = z.strictObject({
  blocked: booleanParam.optional(),
  qualificationLevel: textParam(50).optional(),
  search: textParam(100).optional(),
  top: intParam(1, 100, 50),
  skip: intParam(0, 100_000, 0),
});
