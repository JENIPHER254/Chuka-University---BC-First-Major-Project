import { odataString } from '../../../shared/utils/odata.js';

/**
 * Standard Business Central Customer records — `api/v2.0/.../customers`.
 *
 * Students ARE customers: the university's admission transaction creates a
 * standard Customer whose No. is the admission number, and `CHU Student` holds
 * only the academic side of that admission. So identity and contact details are
 * read from here, not from a second student master.
 *
 * Deliberately read-only, and deliberately not a "student" entity set: a customer
 * may be a supplier-side debtor or any other customer type. Only customers that
 * actually have a `CHU Student` row are treated as students by the API.
 */
export function createCustomersResource({ bc }) {
  const ENTITY_SET = 'customers';

  return {
    async getByNo(no) {
      return bc.getStandardOne(ENTITY_SET, no);
    },

    /**
     * Reads the customers behind one page of admission records in a single query.
     * `nos` is bounded by the caller's page size, so the filter cannot grow without
     * limit from user input.
     */
    async listByNos(nos) {
      const unique = [...new Set(nos.filter((no) => typeof no === 'string' && no !== ''))];
      if (unique.length === 0) return { items: [], truncated: false, pages: 0 };

      const filter = unique.map((no) => `no eq ${odataString(no)}`).join(' or ');
      return bc.getAllStandard(ENTITY_SET, {
        query: { $filter: filter, $top: unique.length },
      });
    },
  };
}
