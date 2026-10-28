import { allOf, contains, equals } from '../../../shared/utils/odata.js';
import { buildPage } from '../../../shared/utils/page.js';
import { toUnit, toUnitList } from './units.mapper.js';

export function buildUnitFilter({ blocked, search }) {
  return allOf(
    blocked !== undefined ? equals('blocked', blocked) : undefined,
    search ? contains('name', search) : undefined,
  );
}

export function createUnitsService({ resource }) {
  return {
    async list(query) {
      const { items, truncated, pages } = await resource.listUnits({
        filter: buildUnitFilter(query),
        top: query.top,
        skip: query.skip,
      });

      const units = toUnitList(items);

      return {
        items: units,
        page: buildPage({
          top: query.top,
          skip: query.skip,
          returned: units.length,
          truncated,
          bcPages: pages,
        }),
      };
    },

    async getByCode(code) {
      return toUnit(await resource.getUnit(code));
    },
  };
}
