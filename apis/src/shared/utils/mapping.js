import { BadGatewayError } from '../errors/app-error.js';

/**
 * Record-mapping helpers shared by every module's mapper.
 *
 * The rule these enforce: **never invent a value Business Central guarantees.**
 * Defaulting a missing integer to 0 would, for example, turn an absent payment
 * threshold into "inherit the university default" — a silent change of meaning
 * that no caller could detect. A missing required value is an upstream contract
 * violation, so it becomes a 502 BC_INVALID_RESPONSE and is logged.
 *
 * Optional values (free-text fields, dates that AL allows to be blank) map to
 * `null`, which is honest: "BC has no value here".
 */

export function invalidRecord(label, reason, record) {
  return new BadGatewayError(
    `Business Central returned an invalid ${label} record (${reason})`,
    'BC_INVALID_RESPONSE',
    {
      receivedKeys: record && typeof record === 'object' ? Object.keys(record) : typeof record,
    },
  );
}

export function requireText(record, field, label) {
  const value = record[field];
  if (typeof value !== 'string' || value.length === 0) {
    throw invalidRecord(label, `${field} must be a non-empty string`, record);
  }
  return value;
}

/** Text that AL permits to be blank: missing becomes "", never null, to keep one shape. */
export function textOrEmpty(record, field) {
  return typeof record[field] === 'string' ? record[field] : '';
}

/** Optional text: absent/empty becomes null so callers can tell "no value". */
export function optionalText(record, field) {
  const value = record[field];
  return typeof value === 'string' && value !== '' ? value : null;
}

export function requireInteger(record, field, label) {
  const value = record[field];
  if (typeof value === 'number' && Number.isInteger(value)) return value;
  throw invalidRecord(label, `${field} must be an integer`, record);
}

export function requireNumber(record, field, label) {
  const value = record[field];
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  throw invalidRecord(label, `${field} must be a number`, record);
}

export function requireBoolean(record, field, label) {
  const value = record[field];
  if (typeof value === 'boolean') return value;
  throw invalidRecord(label, `${field} must be a boolean`, record);
}

/**
 * A date that AL may leave blank. BC serialises Date fields as `YYYY-MM-DD`;
 * anything else means the contract changed, so it is rejected rather than
 * passed through as an ambiguous string.
 */
export function optionalDate(record, field, label) {
  const value = record[field];
  if (value === undefined || value === null || value === '') return null;
  // Business Central serialises an uninitialised Date as year 0001. Treat it
  // as blank so clients do not render or submit 0001-xx-xx as a real date.
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return Number(value.slice(0, 4)) < 1900 ? null : value;
  }
  throw invalidRecord(label, `${field} must be a YYYY-MM-DD date`, record);
}

/**
 * Drop keys whose value is `undefined`.
 *
 * Create payloads are built this way on purpose: AL applies its own defaults to
 * fields that are not sent, while an explicit `null` would clear them. Sending
 * only what the caller actually provided is what keeps those defaults intact.
 */
export function omitUndefined(input) {
  return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
}

/** Map a collection, refusing anything that is not an array. */
export function mapList(records, mapper, label) {
  if (!Array.isArray(records)) {
    throw new BadGatewayError(
      `Business Central returned an invalid ${label} collection`,
      'BC_INVALID_RESPONSE',
      { received: typeof records },
    );
  }
  return records.map(mapper);
}
