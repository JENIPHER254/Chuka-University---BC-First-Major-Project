import { allOf, contains, equals } from '../../shared/utils/odata.js';
import { buildPage } from '../../shared/utils/page.js';
import { NotFoundError } from '../../shared/errors/app-error.js';
import { toStudent, toStudentList } from './students.mapper.js';

export function buildStudentFilter({ programmeCode, academicYearCode, blocked, search }) {
  return allOf(
    programmeCode ? equals('programmeCode', programmeCode) : undefined,
    academicYearCode ? equals('academicYearCode', academicYearCode) : undefined,
    blocked !== undefined ? equals('blocked', blocked) : undefined,
    search ? contains('lastName', search) : undefined,
  );
}

/**
 * Reads the standard Customer record behind each admission row.
 *
 * Identity and contact details belong to the Customer, so the API joins them in
 * rather than keeping a second copy in the AL extension. The read is bounded by the
 * page size and batched into one query; when it fails, the students are still
 * returned with `customer: null` and a warning, because a partial answer that says
 * so beats pretending the admission record's own copy of the name is authoritative.
 */
export function createStudentsService({ resource, customers, logger }) {
  async function loadCustomers(customerNos) {
    if (!customers || customerNos.length === 0) return { byNo: new Map(), warnings: [] };

    try {
      const { items } = await customers.listByNos(customerNos);
      const byNo = new Map(
        items.map((record) => [record?.no, record]).filter(([no]) => typeof no === 'string'),
      );
      return { byNo, warnings: [] };
    } catch (error) {
      logger?.warn('customer records could not be read; students returned without them', {
        code: error?.code ?? 'ERROR',
      });
      return {
        byNo: new Map(),
        warnings: [
          {
            code: 'CUSTOMER_READ_FAILED',
            message:
              'The admission records were read, but the matching Business Central customers could not be. Names and contact details come from those customers, so they are shown as unavailable.',
          },
        ],
      };
    }
  }

  async function list(query) {
    const { items, truncated, pages } = await resource.list({
      filter: buildStudentFilter(query),
      top: query.top,
      skip: query.skip,
    });

    const customerNos = items.map((record) => record?.customerNo).filter(Boolean);
    const { byNo, warnings } = await loadCustomers(customerNos);

    const students = toStudentList(items, byNo);

    return {
      items: students,
      warnings,
      page: buildPage({
        top: query.top,
        skip: query.skip,
        returned: students.length,
        truncated,
        bcPages: pages,
      }),
    };
  }

  async function getByNo(no) {
    const record = await resource.getByNo(no);
    const { byNo, warnings } = await loadCustomers(record?.customerNo ? [record.customerNo] : []);

    return { student: toStudent(record, byNo.get(record?.customerNo ?? '')), warnings };
  }

  /**
   * Every admitted student in one response, with the same optional filters as the
   * paged list.
   *
   * It walks the ordinary list contract a page at a time instead of sending an
   * unbounded `$top`: each page keeps the Customer enrichment query small (one
   * `no eq …` per student, never thousands), and Business Central still enforces
   * its own page size. The walk stops on a short page — `hasMore` is exact for
   * `top`-sized requests — and the 100,000 record ceiling is the same bound the
   * normal list uses for `skip`, so a runaway dataset is reported as `truncated`
   * rather than returned as an unbounded response.
   */
  async function listAll(query) {
    const pageSize = 100;
    const items = [];
    const warnings = [];
    let skip = 0;
    let truncated = false;

    for (;;) {
      const page = await list({ ...query, top: pageSize, skip });
      items.push(...page.items);

      for (const warning of page.warnings) {
        if (!warnings.some((seen) => seen.code === warning.code)) warnings.push(warning);
      }

      if (page.page.truncated) truncated = true;
      if (!page.page.hasMore || page.items.length === 0) break;

      skip += page.items.length;
      if (skip >= 100_000) {
        truncated = true;
        break;
      }
    }

    return { items, count: items.length, warnings, truncated };
  }

  return {
    list,
    getByNo,
    listAll,

    /**
     * A student's own record. The account's Customer No. is the link; an account
     * that was never linked is told so instead of guessing which student it is.
     */
    async getForAccount(customerNo) {
      if (!customerNo) {
        throw new NotFoundError(
          'This portal account is not linked to a student record. Ask the registrar to link it to your customer number.',
        );
      }
      return getByNo(customerNo);
    },
  };
}
