import { z } from 'zod';

/**
 * Schema helpers for the GET read contract.
 *
 * A query string carries everything as text, so the same field needs a different
 * schema from the one its JSON body twin uses: `top=50` must become the integer
 * 50 rather than the string "50", and `blocked=false` must become the boolean
 * false rather than the truthy string "false" (`Boolean('false')` is `true`, which
 * is the classic bug in this area).
 *
 * Coercion is deliberate but bounded: `top=abc` becomes NaN and fails `.int()`
 * with the same 400 the POST form produces for `{"top": "abc"}`. Nothing here
 * silently repairs a value.
 */

/**
 * Integer query parameter.
 *
 * @param {number} min Smallest accepted value
 * @param {number} max Largest accepted value
 * @param {number} [fallback] Default applied when the parameter is absent
 */
export function intParam(min, max, fallback) {
  const schema = z.coerce.number().int().min(min).max(max);
  return fallback === undefined ? schema : schema.default(fallback);
}

/**
 * Boolean query parameter.
 *
 * `true`/`false` are the documented spellings; `1`/`0` are accepted because they
 * are what hand-written URLs and old bookmarks contain.
 */
export const booleanParam = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1');

/** Trimmed, non-empty text query parameter with an upper length bound. */
export function textParam(max) {
  return z.string().trim().min(1).max(max);
}
