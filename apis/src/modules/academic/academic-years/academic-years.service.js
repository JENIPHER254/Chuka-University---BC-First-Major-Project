import { buildPage } from '../../../shared/utils/page.js';
import { toAcademicYear, toAcademicYearList } from './academic-years.mapper.js';

export function createAcademicYearsService({ resource }) {
  return {
    async list(query) {
      const { items, truncated, pages } = await resource.listAcademicYears({
        top: query.top,
        skip: query.skip,
      });

      const academicYears = toAcademicYearList(items);

      return {
        items: academicYears,
        page: buildPage({
          top: query.top,
          skip: query.skip,
          returned: academicYears.length,
          truncated,
          bcPages: pages,
        }),
      };
    },

    async getByCode(code) {
      return toAcademicYear(await resource.getAcademicYear(code));
    },
  };
}
