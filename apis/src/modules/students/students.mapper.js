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
 * AL API page 50188 (`students`, key `No.`) — the academic admission record — plus
 * the standard Business Central Customer behind it.
 *
 * `no` is the admission number AND the standard Customer No.: AL sets the Customer
 * No. to the admission number when the Dean approves an application. Students are
 * therefore customers, and the standard Customer remains the source for identity
 * and contact data; `CHU Student` adds the programme, year, application and blocked
 * state that a Customer has no field for.
 *
 * `customer` is null when the Customer could not be read (or does not exist). That
 * is reported as null rather than assuming the customer record matches — a second
 * copy of a person's name is exactly what "no duplicated student master" forbids.
 */
const LABEL = 'student';

export function toCustomer(record) {
  if (!record || typeof record !== 'object') return null;

  const no = typeof record.no === 'string' ? record.no : '';
  if (!no) return null;

  return {
    no,
    name: typeof record.displayName === 'string' ? record.displayName : '',
    email: typeof record.email === 'string' ? record.email : '',
    phoneNo: typeof record.phoneNo === 'string' ? record.phoneNo : '',
    blocked: record.blocked === true,
  };
}

export function toStudent(record, customer) {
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
    admissionStatus: optionalText(record, 'admissionStatus'),
    blocked: requireBoolean(record, 'blocked', LABEL),
    customer: toCustomer(customer),
  };
}

export function toStudentList(records, customerByNo = new Map()) {
  return mapList(
    records,
    (record) => toStudent(record, customerByNo.get(record?.customerNo ?? '')),
    'students',
  );
}
