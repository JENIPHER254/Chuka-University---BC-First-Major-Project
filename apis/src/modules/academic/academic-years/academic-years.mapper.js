import {
  invalidRecord,
  mapList,
  optionalDate,
  optionalText,
  requireText,
} from '../../../shared/utils/mapping.js';

/**
 * AL API page 50184 (`academicYears`, key `Code`).
 * Fields: code, description, startDate, endDate.
 */
const LABEL = 'academic year';

export function toAcademicYear(record) {
  if (!record || typeof record !== 'object') {
    throw invalidRecord(LABEL, 'record is not an object', record);
  }

  return {
    code: requireText(record, 'code', LABEL),
    description: optionalText(record, 'description'),
    startDate: optionalDate(record, 'startDate', LABEL),
    endDate: optionalDate(record, 'endDate', LABEL),
  };
}

export function toAcademicYearList(records) {
  return mapList(records, toAcademicYear, 'academic years');
}
