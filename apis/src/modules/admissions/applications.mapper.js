import {
  invalidRecord,
  mapList,
  optionalDate,
  optionalText,
  requireText,
  textOrEmpty,
} from '../../shared/utils/mapping.js';

/**
 * AL API page 50187 (`studentApplications`, key `Application No.`).
 *
 * The page exposes the full applicant record plus the approval audit trail,
 * including `hodComments` / `deanComments` (table fields 42/45). Those are the
 * reasoning behind a decision, so they are optional: a pending or rejected
 * application has neither.
 *
 * Applicants are people: this response contains names, dates of birth and ID
 * numbers. It is served behind the bearer-token requirement on `/api/v1`, and
 * must stay on a trusted network.
 */
const LABEL = 'student application';
const enumText = (record, key) => {
  const value = optionalText(record, key);
  return value?.replaceAll('_x0020_', ' ') ?? value;
};

export function toApplication(record) {
  if (!record || typeof record !== 'object') {
    throw invalidRecord(LABEL, 'record is not an object', record);
  }

  return {
    applicationNo: requireText(record, 'applicationNo', LABEL),
    firstName: textOrEmpty(record, 'firstName'),
    middleName: textOrEmpty(record, 'middleName'),
    lastName: textOrEmpty(record, 'lastName'),
    dateOfBirth: optionalDate(record, 'dateOfBirth', LABEL),
    // Enum "CHU Gender" (50106)
    gender: enumText(record, 'gender'),
    nationalIdNo: optionalText(record, 'nationalIdNo'),
    passportNo: optionalText(record, 'passportNo'),
    email: optionalText(record, 'email'),
    phoneNo: optionalText(record, 'phoneNo'),
    parentGuardianName: optionalText(record, 'parentGuardianName'),
    parentGuardianPhone: optionalText(record, 'parentGuardianPhone'),
    programmeCode: optionalText(record, 'programmeCode'),
    academicYearCode: optionalText(record, 'academicYearCode'),
    applicationDate: optionalDate(record, 'applicationDate', LABEL),
    // Enum "CHU Application Fee Status" (50107)
    applicationFeeStatus: enumText(record, 'applicationFeeStatus'),
    paymentCode: optionalText(record, 'paymentCode'),
    paymentDate: optionalDate(record, 'paymentDate', LABEL),
    paymentAmount: record.paymentAmount == null || record.paymentAmount === '' ? null : Number(record.paymentAmount),
    // Enum "CHU Application Status" (50101):
    // Draft | Submitted | HOD Approved | Rejected | Approved
    status: enumText(record, 'status'),
    hodApprovedBy: optionalText(record, 'hodApprovedBy'),
    hodApprovalDate: optionalDate(record, 'hodApprovalDate', LABEL),
    // Text[250]: the HOD's note on the decision, blank until the HOD acts.
    hodComments: optionalText(record, 'hodComments'),
    deanApprovedBy: optionalText(record, 'deanApprovedBy'),
    deanApprovalDate: optionalDate(record, 'deanApprovalDate', LABEL),
    // Text[250]: the Dean's note on the decision, blank until the Dean acts.
    deanComments: optionalText(record, 'deanComments'),
    rejectedBy: optionalText(record, 'rejectedBy'),
    rejectionDate: optionalDate(record, 'rejectionDate', LABEL),
    rejectionReason: optionalText(record, 'rejectionReason'),
    admissionLetterIssued: record.admissionLetterIssued === true,
    admissionLetterIssuedBy: optionalText(record, 'admissionLetterIssuedBy'),
    admissionLetterIssuedDate: optionalDate(record, 'admissionLetterIssuedDate', LABEL),
    admissionLetterSigned: record.admissionLetterSigned === true,
    admissionLetterSignedBy: optionalText(record, 'admissionLetterSignedBy'),
    admissionLetterSignedDate: optionalDate(record, 'admissionLetterSignedDate', LABEL),
  };
}

export function toApplicationList(records) {
  return mapList(records, toApplication, 'student applications');
}
