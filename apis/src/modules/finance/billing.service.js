import { equals } from '../../shared/utils/odata.js';
import { toInvoiceLinkList } from './invoice-links/invoice-links.mapper.js';

/**
 * Billing operations — AL owns all of it.
 *
 * `GenerateStudentInvoice` scans eligible unbilled charges first and only then
 * creates ONE standard sales invoice with a line per charge plus the link rows, in
 * a single AL transaction. `CreateCreditMemo` only works for posted invoices. The
 * API never posts a document: posting stays in the Business Central client.
 *
 * Duplicate protection is AL's: the invoice scan finds nothing eligible the second
 * time and the operation fails, and `CHU Invoice Link`'s primary key blocks a
 * duplicate billing row. That is why there is no idempotency store here.
 */
export function createBillingService({ bc, financeResource }) {
  async function readBack(description, fn) {
    try {
      return { value: await fn(), warnings: [] };
    } catch (error) {
      return {
        value: undefined,
        warnings: [
          {
            code: 'READ_BACK_FAILED',
            message: `The operation succeeded, but ${description} could not be read back (${error.code ?? 'ERROR'}). Reload to see the current state.`,
          },
        ],
      };
    }
  }

  async function linksForInvoice(invoiceNo) {
    const { items } = await financeResource.listInvoiceLinks({
      filter: equals('invoiceNo', invoiceNo),
      top: 100,
    });
    return toInvoiceLinkList(items);
  }

  return {
    async generateInvoice({ studentNo, semesterCode }) {
      const invoiceNo = (
        await bc.postAction('GenerateStudentInvoice', { studentNo, semesterCode })
      ).value;

      const { value, warnings } = await readBack('the billed charges', () =>
        linksForInvoice(invoiceNo),
      );

      return { invoiceNo, invoiceLinks: value, warnings };
    },

    async createCreditMemo({ studentNo, semesterCode, chargeCode }) {
      const creditMemoNo = (
        await bc.postAction('CreateCreditMemo', { studentNo, semesterCode, chargeCode })
      ).value;

      return { creditMemoNo, warnings: [] };
    },
  };
}
