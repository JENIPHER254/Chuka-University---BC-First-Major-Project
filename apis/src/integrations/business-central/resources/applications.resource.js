/**
 * Applications resource — AL API page 50187 (`studentApplications`, key
 * `Application No.`).
 *
 * The page is read-only (insert/modify/delete disabled), so applications are only
 * ever *read* here. Every state change goes through codeunit 50153's actions,
 * which is what keeps the sequential HOD → Dean workflow enforceable.
 *
 * @param {object} options
 * @param {ReturnType<import('../bc.client.js').createBcClient>} options.bc
 */
export function createApplicationsResource({ bc }) {
  const ENTITY_SET = 'studentApplications';

  return {
    async list({ filter, top, skip }) {
      const query = { $orderby: 'applicationNo', $top: top };
      if (skip) query.$skip = skip;
      if (filter) query.$filter = filter;

      return bc.getAll(ENTITY_SET, { query });
    },

    async getByApplicationNo(applicationNo) {
      return bc.getOne(ENTITY_SET, applicationNo);
    },
  };
}
