import { equals } from '../../../shared/utils/odata.js';

/**
 * Registration resource — AL API pages 50189 (`semesterRegistrations`) and
 * 50190 (`unitRegistrations`), both read-only.
 *
 * Registration itself is created and committed by codeunit 50145 through the
 * operations codeunit, which re-checks the payment threshold at every step.
 * These reads exist so the API can report what AL actually stored after an
 * operation, instead of echoing the request back.
 *
 * @param {object} options
 * @param {ReturnType<import('../bc.client.js').createBcClient>} options.bc
 */
export function createRegistrationResource({ bc }) {
  return {
    async getSemesterRegistration(registrationNo) {
      return bc.getOne('semesterRegistrations', registrationNo);
    },

    /** Registrations, ordered by number so paging is stable. */
    async listSemesterRegistrations({ filter, top = 50, skip = 0 }) {
      const query = { $orderby: 'registrationNo', $top: top };
      if (skip) query.$skip = skip;
      if (filter) query.$filter = filter;

      return bc.getAll('semesterRegistrations', { query });
    },

    /** Unit lines of one registration, ordered by line number. */
    async listUnitRegistrations({ registrationNo, top = 100, skip = 0 }) {
      const query = {
        $filter: equals('registrationNo', registrationNo),
        $orderby: 'lineNo',
        $top: top,
      };
      if (skip) query.$skip = skip;

      return bc.getAll('unitRegistrations', { query });
    },
  };
}
