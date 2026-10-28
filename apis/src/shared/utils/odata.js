/**
 * OData filter helpers.
 *
 * Every module builds its `$filter` from validated input, and every string that
 * becomes part of a filter must be quoted and escaped. Centralising that here
 * means there is exactly one implementation of "how user input becomes a query
 * string" — the one that is tested — instead of seven copies that can drift.
 */

/** OData string literal: single-quoted, embedded quotes doubled. */
export function odataString(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

/** `field eq value` — strings quoted, booleans/numbers literal. */
export function equals(field, value) {
  const literal =
    typeof value === 'string' ? odataString(value) : String(value);
  return `${field} eq ${literal}`;
}

/** `contains(field,'value')` — case-insensitive substring match in BC. */
export function contains(field, value) {
  return `contains(${field},${odataString(value)})`;
}

/**
 * Join clauses, dropping the ones that were not supplied.
 * Returns `undefined` when there is nothing to filter, so callers never send
 * `$filter=` with an empty value.
 */
export function allOf(...clauses) {
  const present = clauses.flat().filter((clause) => typeof clause === 'string' && clause.length > 0);
  return present.length > 0 ? present.join(' and ') : undefined;
}
