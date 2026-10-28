import {
  invalidRecord,
  mapList,
  requireBoolean,
  requireNumber,
  requireText,
  textOrEmpty,
} from '../../../shared/utils/mapping.js';

/**
 * AL API page 50186 (`units`, key `Code`).
 * Fields: code, name, creditHours, blocked.
 *
 * `creditHours` is AL `Decimal` (table 50139), so a unit may be allocated
 * fractional credit (e.g. 1.5). It is read as a number, never coerced to an
 * integer — rounding it would misreport the academic record.
 *
 * Note what is NOT here: the programme→unit allocation (CHU Programme Unit,
 * table 50142) has no API page, so "units offered by programme 101 at stage 2"
 * cannot be answered yet. Guessing it from `units` alone would be wrong.
 */
const LABEL = 'unit';

export function toUnit(record) {
  if (!record || typeof record !== 'object') {
    throw invalidRecord(LABEL, 'record is not an object', record);
  }

  return {
    code: requireText(record, 'code', LABEL),
    name: textOrEmpty(record, 'name'),
    creditHours: requireNumber(record, 'creditHours', LABEL),
    blocked: requireBoolean(record, 'blocked', LABEL),
  };
}

export function toUnitList(records) {
  return mapList(records, toUnit, 'units');
}
