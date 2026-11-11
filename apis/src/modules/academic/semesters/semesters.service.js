import { allOf, equals } from '../../../shared/utils/odata.js';
import { omitUndefined } from '../../../shared/utils/mapping.js';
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

    /**
     * Create a semester through AL API page 50185 (insert is allowed here).
     * The stored record is returned, so any AL default is what the caller sees.
     *
     * @param {object} input validated create input
     */
    async create(input) {
      const { record } = await resource.createSemester(omitUndefined(input));
      return toSemester(record);
    },

    async update(code, input) {
      return toSemester(await resource.updateSemester(code, omitUndefined(input)));
    },

    async delete(code) {
      await resource.deleteSemester(code);
    },
  };
}
