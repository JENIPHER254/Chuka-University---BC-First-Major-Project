import {
  invalidRecord,
  mapList,
  optionalDate,
  optionalText,
  requireText,
} from '../../../shared/utils/mapping.js';

/**
 * AL API page 50185 (`semesters`, key `Code`).
 * Fields: code, description, academicYearCode, startDate, endDate.
 */
const LABEL = 'semester';

export function toSemester(record) {
  if (!record || typeof record !== 'object') {
    throw invalidRecord(LABEL, 'record is not an object', record);
  }

  return {
    code: requireText(record, 'code', LABEL),
    description: optionalText(record, 'description'),
    academicYearCode: optionalText(record, 'academicYearCode'),
    startDate: optionalDate(record, 'startDate', LABEL),
    endDate: optionalDate(record, 'endDate', LABEL),
  };
}

export function toSemesterList(records) {
  return mapList(records, toSemester, 'semesters');
}
