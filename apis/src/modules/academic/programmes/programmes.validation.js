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
