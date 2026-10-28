import { allOf, contains, equals } from '../../../shared/utils/odata.js';
import { buildPage } from '../../../shared/utils/page.js';
import { toProgramme, toProgrammeList } from './programmes.mapper.js';

/**
 * Translate the module's query options into an OData $filter.
 *
 * Exported so the escaping rules are testable on their own — this is where user
 * input becomes part of a query string, so a quote in a search term must not be
 * able to break or extend the filter.
 */
export function buildProgrammeFilter({ blocked, qualificationLevel, search }) {
  return allOf(
    blocked !== undefined ? equals('blocked', blocked) : undefined,
    qualificationLevel ? equals('qualificationLevel', qualificationLevel) : undefined,
    search ? contains('name', search) : undefined,
  );
}

/**
 * Programmes service.
 *
 * Read-only orchestration today. When master-data writes arrive (Phase 6 —
 * `programmes` is one of the five entity sets AL allows writes on), the create
 * and update paths belong here, including the double-submit protection BC does
 * not provide for API-page writes.
 */
export function createProgrammesService({ resource }) {
  return {
    /** @param {{ blocked?: boolean, qualificationLevel?: string, search?: string, top: number, skip: number }} query */
    async list(query) {
      const { items, truncated, pages } = await resource.list({
        filter: buildProgrammeFilter(query),
        top: query.top,
        skip: query.skip,
      });

      const programmes = toProgrammeList(items);

      return {
        items: programmes,
        page: buildPage({
          top: query.top,
          skip: query.skip,
          returned: programmes.length,
          truncated,
          bcPages: pages,
        }),
      };
    },

    /** @param {string} code */
    async getByCode(code) {
      // A missing programme makes BC answer 404, which bc.errors maps to a
      // NotFoundError — no need to invent a second "not found" path here.
      return toProgramme(await resource.getByCode(code));
    },
  };
}
