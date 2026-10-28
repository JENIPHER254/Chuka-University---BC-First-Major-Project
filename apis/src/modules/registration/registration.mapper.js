import {
  invalidRecord,
  mapList,
  optionalDate,
  optionalText,
  requireBoolean,
  requireInteger,
  requireText,
} from '../../shared/utils/mapping.js';

/**
 * AL API pages 50189 (semester registration) and 50190 (unit lines).
 *
 * `registeredAt` and `invoiceLinks.invoiceDate` are DateTime/Date values; BC
 * serialises DateTime as an ISO timestamp, so it is passed through as text rather
 * than coerced into a Date the API cannot timezone-safely reconstruct.
 */
const HEADER_LABEL = 'semester registration';
const LINE_LABEL = 'unit registration';

export function toSemesterRegistration(record) {
  if (!record || typeof record !== 'object') {
    throw invalidRecord(HEADER_LABEL, 'record is not an object', record);
  }

  return {
    registrationNo: requireText(record, 'registrationNo', HEADER_LABEL),
    studentNo: optionalText(record, 'studentNo'),
    programmeCode: optionalText(record, 'programmeCode'),
    customerNo: optionalText(record, 'customerNo'),
    semesterCode: optionalText(record, 'semesterCode'),
    registrationDate: optionalDate(record, 'registrationDate', HEADER_LABEL),
    // Enum "CHU Registration Status" (50103): Open | Registered | Cancelled
    status: optionalText(record, 'status'),
    registeredBy: optionalText(record, 'registeredBy'),
    registeredAt: optionalText(record, 'registeredAt'),
  };
}

export function toRegistrationList(records) {
  return mapList(records, toSemesterRegistration, 'semester registrations');
}

export function toUnitRegistration(record) {
  if (!record || typeof record !== 'object') {
    throw invalidRecord(LINE_LABEL, 'record is not an object', record);
  }

  return {
    registrationNo: requireText(record, 'registrationNo', LINE_LABEL),
    lineNo: requireInteger(record, 'lineNo', LINE_LABEL),
    unitCode: requireText(record, 'unitCode', LINE_LABEL),
    stage: requireInteger(record, 'stage', LINE_LABEL),
    mandatory: requireBoolean(record, 'mandatory', LINE_LABEL),
    status: optionalText(record, 'status'),
  };
}

export function toUnitRegistrationList(records) {
  return mapList(records, toUnitRegistration, 'unit registrations');
}
