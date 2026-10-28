import { allOf, equals } from '../../shared/utils/odata.js';
import { buildPage } from '../../shared/utils/page.js';
import { toCharge, toChargeList } from './charges.mapper.js';

export function buildChargeFilter({ programmeCode, semesterCode, stage, mandatory }) {
  return allOf(
    programmeCode ? equals('programmeCode', programmeCode) : undefined,
    semesterCode ? equals('semesterCode', semesterCode) : undefined,
    stage !== undefined ? equals('stage', stage) : undefined,
    mandatory !== undefined ? equals('mandatory', mandatory) : undefined,
  );
}

export function createChargesService({ resource }) {
  return {
    async list(query) {
      const { items, truncated, pages } = await resource.listCharges({
        filter: buildChargeFilter(query),
        top: query.top,
        skip: query.skip,
      });

      const charges = toChargeList(items);

      return {
        items: charges,
        page: buildPage({
          top: query.top,
          skip: query.skip,
          returned: charges.length,
          truncated,
          bcPages: pages,
        }),
      };
    },

    async getByCode(chargeCode) {
      return toCharge(await resource.getCharge(chargeCode));
    },
  };
}
