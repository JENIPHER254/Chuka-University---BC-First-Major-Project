import {
  invalidRecord,
  mapList,
  optionalDate,
  optionalText,
  requireBoolean,
  requireText,
  textOrEmpty,
} from '../../shared/utils/mapping.js';

/**
 * AL API page 50188 (`students`, key `No.`).
 *
 * `no` is the admission number AND the standard Customer No. — AL creates the
 * Customer at admission with the same identifier. That is why `customerNo` is
 * exposed: it is the key for reading standard BC customer data, not a separate
 * student record.
 *
 * Students are people: this response contains names, dates of birth and ID
 * numbers. It must not be exposed without authentication (Phase 7).
 */
const LABEL = 'student';

export function toStudent(record) {
  if (!record || typeof record !== 'object') {
    throw invalidRecord(LABEL, 'record is not an object', record);
  }

  return {
    no: requireText(record, 'no', LABEL),
    firstName: textOrEmpty(record, 'firstName'),
    middleName: textOrEmpty(record, 'middleName'),
    lastName: textOrEmpty(record, 'lastName'),
    dateOfBirth: optionalDate(record, 'dateOfBirth', LABEL),
    // Enum "CHU Gender" (50106)
    gender: optionalText(record, 'gender'),
    nationalIdNo: optionalText(record, 'nationalIdNo'),
    email: optionalText(record, 'email'),
    phoneNo: optionalText(record, 'phoneNo'),
    programmeCode: optionalText(record, 'programmeCode'),
    academicYearCode: optionalText(record, 'academicYearCode'),
    customerNo: optionalText(record, 'customerNo'),
    applicationNo: optionalText(record, 'applicationNo'),
    admissionDate: optionalDate(record, 'admissionDate', LABEL),
    blocked: requireBoolean(record, 'blocked', LABEL),
  };
}

export function toStudentList(records) {
  return mapList(records, toStudent, 'students');
}
