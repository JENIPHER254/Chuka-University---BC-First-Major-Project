import { allOf, equals } from '../../../shared/utils/odata.js';
import { buildPage } from '../../../shared/utils/page.js';
import { toSemester, toSemesterList } from './semesters.mapper.js';

export function buildSemesterFilter({ academicYearCode }) {
  return allOf(academicYearCode ? equals('academicYearCode', academicYearCode) : undefined);
}

export function createSemestersService({ resource }) {
  return {
    async list(query) {
      const { items, truncated, pages } = await resource.listSemesters({
        filter: buildSemesterFilter(query),
        top: query.top,
        skip: query.skip,
      });

      const semesters = toSemesterList(items);

      return {
        items: semesters,
        page: buildPage({
          top: query.top,
          skip: query.skip,
          returned: semesters.length,
          truncated,
          bcPages: pages,
        }),
      };
    },

    async getByCode(code) {
      return toSemester(await resource.getSemester(code));
    },
  };
}
