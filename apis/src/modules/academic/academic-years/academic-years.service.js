import { omitUndefined } from '../../../shared/utils/mapping.js';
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

    /**
     * Create an academic year through AL API page 50184 (insert is allowed here).
     * The stored record is returned, so AL's own defaults are what the caller sees.
     *
     * @param {object} input validated create input
     */
    async create(input) {
      const { record } = await resource.createAcademicYear(omitUndefined(input));
      return toAcademicYear(record);
    },

    async update(code, input) {
      return toAcademicYear(await resource.updateAcademicYear(code, omitUndefined(input)));
    },

    async delete(code) {
      await resource.deleteAcademicYear(code);
    },
  };
}
