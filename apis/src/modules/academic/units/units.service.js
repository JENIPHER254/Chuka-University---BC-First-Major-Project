import { allOf, contains, equals } from '../../../shared/utils/odata.js';
import { omitUndefined } from '../../../shared/utils/mapping.js';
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

    /**
     * Create a unit through AL API page 50186 (insert is allowed on this page).
     * The response is the stored unit, so a credit-hours default applied by AL is
     * what the caller sees.
     *
     * @param {object} input validated create input
     */
    async create(input) {
      const { record } = await resource.createUnit(omitUndefined(input));
      return toUnit(record);
    },

    async update(code, input) {
      return toUnit(await resource.updateUnit(code, omitUndefined(input)));
    },

    async delete(code) {
      await resource.deleteUnit(code);
    },
  };
}
