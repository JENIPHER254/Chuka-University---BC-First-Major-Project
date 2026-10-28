import {
  invalidRecord,
  mapList,
  optionalText,
  requireBoolean,
  requireInteger,
  requireNumber,
  requireText,
} from '../../shared/utils/mapping.js';

/**
 * AL API page 50191 (`studentCharges`, key `Charge Code`).
 *
 * `stage` 0 and a blank `programmeCode`/`semesterCode` mean "applies to any" in
 * AL — they are passed through as-is rather than normalised to null, because 0 is
 * a meaningful scope value, not a missing one.
 *
 * `amount` is a BC Decimal, so it arrives as a JSON number and is kept as one.
 * It is NOT rounded or reformatted: currency handling belongs to BC.
 */
const LABEL = 'student charge';

export function toCharge(record) {
  if (!record || typeof record !== 'object') {
    throw invalidRecord(LABEL, 'record is not an object', record);
  }

  return {
    chargeCode: requireText(record, 'chargeCode', LABEL),
    description: optionalText(record, 'description'),
    // Enum "CHU Charge Account Type" (50104): G/L Account | Item
    accountType: optionalText(record, 'accountType'),
    accountNo: optionalText(record, 'accountNo'),
    amount: requireNumber(record, 'amount', LABEL),
    programmeCode: optionalText(record, 'programmeCode'),
    stage: requireInteger(record, 'stage', LABEL),
    semesterCode: optionalText(record, 'semesterCode'),
    mandatory: requireBoolean(record, 'mandatory', LABEL),
    vatProdPostingGroup: optionalText(record, 'vatProdPostingGroup'),
  };
}

export function toChargeList(records) {
  return mapList(records, toCharge, 'student charges');
}
