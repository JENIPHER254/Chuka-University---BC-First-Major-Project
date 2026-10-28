import { allOf, contains, equals } from '../../shared/utils/odata.js';
import { buildPage } from '../../shared/utils/page.js';
import { toStudent, toStudentList } from './students.mapper.js';

export function buildStudentFilter({ programmeCode, academicYearCode, blocked, search }) {
  return allOf(
    programmeCode ? equals('programmeCode', programmeCode) : undefined,
    academicYearCode ? equals('academicYearCode', academicYearCode) : undefined,
    blocked !== undefined ? equals('blocked', blocked) : undefined,
    search ? contains('lastName', search) : undefined,
  );
}

export function createStudentsService({ resource }) {
  return {
    async list(query) {
      const { items, truncated, pages } = await resource.list({
        filter: buildStudentFilter(query),
        top: query.top,
        skip: query.skip,
      });

      const students = toStudentList(items);

      return {
        items: students,
        page: buildPage({
          top: query.top,
          skip: query.skip,
          returned: students.length,
          truncated,
          bcPages: pages,
        }),
      };
    },

    async getByNo(no) {
      return toStudent(await resource.getByNo(no));
    },
  };
}
