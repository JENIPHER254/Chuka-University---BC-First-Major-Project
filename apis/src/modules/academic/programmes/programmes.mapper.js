import {
  invalidRecord,
  mapList,
  optionalText,
  requireBoolean,
  requireInteger,
  requireText,
  textOrEmpty,
} from '../../../shared/utils/mapping.js';

/**
 * Business Central ⇄ API contract mapping for programmes.
 *
 * The AL API page (50183) exposes: code, name, qualificationLevel, noOfStages,
 * blocked, upfrontPaymentPct. Names already match, so the mapper's job is shape
 * and type discipline — see shared/utils/mapping.js for why a missing value is an
 * error rather than a default.
 */

const LABEL = 'programme';

/**
 * @param {object} record Raw record from the `programmes` entity set
 * @returns {{ code: string, name: string, qualificationLevel: string|null,
 *   noOfStages: number, blocked: boolean, upfrontPaymentPct: number }}
 */
export function toProgramme(record) {
  if (!record || typeof record !== 'object') {
    throw invalidRecord(LABEL, 'record is not an object', record);
  }

  return {
    code: requireText(record, 'code', LABEL),
    // Text[100], not NotBlank in AL: an empty name is legal data, not an error.
    name: textOrEmpty(record, 'name'),
    // Enum "CHU Qualification Level" — serialised by BC as the enum value name.
    qualificationLevel: optionalText(record, 'qualificationLevel'),
    noOfStages: requireInteger(record, 'noOfStages', LABEL),
    blocked: requireBoolean(record, 'blocked', LABEL),
    // Integer 0–100; 0 means "inherit the University Setup default".
    upfrontPaymentPct: requireInteger(record, 'upfrontPaymentPct', LABEL),
  };
}

/** @param {object[]} records */
export function toProgrammeList(records) {
  return mapList(records, toProgramme, 'programmes');
}
