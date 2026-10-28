/**
 * Academic master-data resource — the AL API pages behind academic years,
 * semesters and units (50184, 50185, 50186).
 *
 * One resource for the three academic entity sets because they are read the same
 * way and always change together; splitting them would add files without adding
 * clarity. All three are ordered by code so BC's server-driven paging is stable.
 *
 * @param {object} options
 * @param {ReturnType<import('../bc.client.js').createBcClient>} options.bc
 */
export function createAcademicResource({ bc }) {
  function collection(entitySet, { filter, top, skip } = {}) {
    const query = { $orderby: 'code', $top: top };
    if (skip) query.$skip = skip;
    if (filter) query.$filter = filter;

    return bc.getAll(entitySet, { query });
  }

  return {
    listAcademicYears: (options) => collection('academicYears', options),
    getAcademicYear: (code) => bc.getOne('academicYears', code),

    listSemesters: (options) => collection('semesters', options),
    getSemester: (code) => bc.getOne('semesters', code),

    listUnits: (options) => collection('units', options),
    getUnit: (code) => bc.getOne('units', code),
  };
}
