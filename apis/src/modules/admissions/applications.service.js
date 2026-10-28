import { allOf, contains, equals } from '../../shared/utils/odata.js';
import { buildPage } from '../../shared/utils/page.js';
import { toApplication, toApplicationList } from './applications.mapper.js';

export function buildApplicationFilter({ status, programmeCode, academicYearCode, search }) {
  return allOf(
    status ? equals('status', status) : undefined,
    programmeCode ? equals('programmeCode', programmeCode) : undefined,
    academicYearCode ? equals('academicYearCode', academicYearCode) : undefined,
    search ? contains('lastName', search) : undefined,
  );
}

export function createApplicationsService({ resource }) {
  return {
    async list(query) {
      const { items, truncated, pages } = await resource.list({
        filter: buildApplicationFilter(query),
        top: query.top,
        skip: query.skip,
      });

      const applications = toApplicationList(items);

      return {
        items: applications,
        page: buildPage({
          top: query.top,
          skip: query.skip,
          returned: applications.length,
          truncated,
          bcPages: pages,
        }),
      };
    },

    async getByApplicationNo(applicationNo) {
      return toApplication(await resource.getByApplicationNo(applicationNo));
    },
  };
}
