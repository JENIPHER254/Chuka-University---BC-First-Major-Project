import { allOf, equals } from '../../../shared/utils/odata.js';
import { buildPage } from '../../../shared/utils/page.js';
import { toCashReceiptJournalList } from './cash-receipt-journals.mapper.js';

export function createCashReceiptJournalsService({ resource }) {
  return {
    async list(query) {
      const { items, truncated, pages } = await resource.listCashReceiptJournals({
        filter: allOf(
          query.applicationNo ? equals('applicationNo', query.applicationNo) : undefined,
          query.paymentCode ? equals('paymentCode', query.paymentCode) : undefined,
        ),
        top: query.top,
        skip: query.skip,
      });
      const rows = toCashReceiptJournalList(items);
      return { items: rows, page: buildPage({ top: query.top, skip: query.skip, returned: rows.length, truncated, bcPages: pages }) };
    },
  };
}
