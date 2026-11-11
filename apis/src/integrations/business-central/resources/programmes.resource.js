/**
 * Programmes resource — the thin layer over the AL API page `programmes`
 * (page 50183, publisher chukauniversity, group admissions, version v1.0).
 *
 * It knows the entity set name, which OData query options the page supports and
 * in which order rows should be read. It knows nothing about HTTP, auth, the
 * public API contract, or business rules.
 *
 * `$orderby=code` is deliberate: BC's server-driven paging is only stable when
 * the sort order is deterministic. Without it, a page-two request could repeat
 * or skip a programme.
 *
 * @param {object} options
 * @param {ReturnType<import('../bc.client.js').createBcClient>} options.bc
 */
export function createProgrammesResource({ bc }) {
  const ENTITY_SET = 'programmes';

  return {
    /**
     * @param {{ filter?: string, top?: number, skip?: number }} [options]
     * @returns {Promise<{ items: object[], truncated: boolean, pages: number }>}
     */
    async list({ filter, top, skip } = {}) {
      const query = { $orderby: 'code', $top: top };

      // Only send $skip when it is meaningful; the API page rejects $skip=0? No —
      // it accepts it, but omitting it keeps URLs and logs shorter.
      if (skip) query.$skip = skip;
      if (filter) query.$filter = filter;

      return bc.getAll(ENTITY_SET, { query });
    },

    /** @param {string} code */
    async getByCode(code) {
      return bc.getOne(ENTITY_SET, code);
    },

    /**
     * Insert a programme. AL owns the rules (code format, blocked flag defaults),
     * so the payload is passed through and the stored record is returned.
     *
     * @param {object} payload fields of the `programme` entity type
     */
    async create(payload) {
      return bc.create(ENTITY_SET, payload);
    },

    /** Update editable fields; the programme code remains the record key. */
    async update(code, payload) {
      return bc.update(ENTITY_SET, code, payload);
    },

    async delete(code) {
      return bc.deleteOne(ENTITY_SET, code);
    },
  };
}
