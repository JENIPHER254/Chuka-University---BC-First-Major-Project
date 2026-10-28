/**
 * Students resource — AL API page 50188 (`students`, key `No.`).
 *
 * Read-only: a student row is created only by Dean approval (student + standard
 * Customer in one AL transaction). There is no API write path to admissions, and
 * there must not be one.
 *
 * @param {object} options
 * @param {ReturnType<import('../bc.client.js').createBcClient>} options.bc
 */
export function createStudentsResource({ bc }) {
  const ENTITY_SET = 'students';

  return {
    /** Ordered by admission number so BC paging is stable. */
    async list({ filter, top, skip, orderBy = 'no' }) {
      const query = { $orderby: orderBy, $top: top };
      if (skip) query.$skip = skip;
      if (filter) query.$filter = filter;

      return bc.getAll(ENTITY_SET, { query });
    },

    async getByNo(no) {
      return bc.getOne(ENTITY_SET, no);
    },
  };
}
