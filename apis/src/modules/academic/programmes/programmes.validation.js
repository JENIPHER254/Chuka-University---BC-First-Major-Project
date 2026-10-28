import { z } from 'zod';

/**
 * Request schemas for the programmes module.
 *
 * Query objects are strict: an unexpected parameter is a client bug, and
 * silently ignoring it hides that bug (a caller filtering by `blocked=true`
 * would otherwise get unblocked programmes and never know why).
 *
 * Limits are deliberate, not cosmetic: `top` is capped so one request cannot ask
 * Business Central for the whole table, and `search` is capped so a filter string
 * cannot grow without bound.
 */

// Accepts ?blocked=true, ?blocked=false, ?blocked=1, ?blocked=0.
// A bare ?blocked (empty string) is rejected rather than guessed at.
const booleanParam = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1');

export const listProgrammesQuerySchema = z.strictObject({
  blocked: booleanParam.optional(),
  // Enum "CHU Qualification Level" (50105): Certificate | Diploma | Degree | Masters | Doctorate
  qualificationLevel: z.string().trim().min(1).max(50).optional(),
  // Substring match on the programme name
  search: z.string().trim().min(1).max(100).optional(),
  top: z.coerce.number().int().min(1).max(100).default(50),
  skip: z.coerce.number().int().min(0).max(100_000).default(0),
});

export const programmeCodeParamSchema = z.object({
  code: z.string().trim().min(1).max(20),
});
