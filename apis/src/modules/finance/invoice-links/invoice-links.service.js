import { allOf, equals } from '../../../shared/utils/odata.js';
import { buildPage } from '../../../shared/utils/page.js';
import { toInvoiceLinkList } from './invoice-links.mapper.js';

export function buildInvoiceLinkFilter({ studentNo, semesterCode, invoiceNo, chargeCode, credited }) {
  return allOf(
    studentNo ? equals('studentNo', studentNo) : undefined,
    semesterCode ? equals('semesterCode', semesterCode) : undefined,
    invoiceNo ? equals('invoiceNo', invoiceNo) : undefined,
    chargeCode ? equals('chargeCode', chargeCode) : undefined,
    credited !== undefined ? equals('credited', credited) : undefined,
  );
}

export function createInvoiceLinksService({ resource }) {
  return {
    async list(query) {
      const { items, truncated, pages } = await resource.listInvoiceLinks({
        filter: buildInvoiceLinkFilter(query),
        top: query.top,
        skip: query.skip,
      });

      const invoiceLinks = toInvoiceLinkList(items);

      return {
        items: invoiceLinks,
        page: buildPage({
          top: query.top,
          skip: query.skip,
          returned: invoiceLinks.length,
          truncated,
          bcPages: pages,
        }),
      };
    },
  };
}
