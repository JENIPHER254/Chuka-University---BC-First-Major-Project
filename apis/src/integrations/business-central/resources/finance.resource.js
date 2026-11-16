/**
 * Finance resource — AL API pages 50191 (`studentCharges`) and 50192
 * (`invoiceLinks`).
 *
 * Read paths only. Posting an invoice or a credit memo is never done from Node:
 * `GenerateStudentInvoice` and `CreateCreditMemo` run inside AL (codeunit 50121),
 * and posting stays in the Business Central client as the AL design intends.
 *
 * @param {object} options
 * @param {ReturnType<import('../bc.client.js').createBcClient>} options.bc
 */
export function createFinanceResource({ bc }) {
  return {
    /** Charge master data. Ordered by charge code for stable paging. */
    async listCharges({ filter, top, skip }) {
      const query = { $orderby: 'chargeCode', $top: top };
      if (skip) query.$skip = skip;
      if (filter) query.$filter = filter;

      return bc.getAll('studentCharges', { query });
    },

    async getCharge(chargeCode) {
      return bc.getOne('studentCharges', chargeCode);
    },

    /**
     * Billing references written by AL when an invoice is generated.
     *
     * The entity has a COMPOSITE key (student, charge, semester, invoice), so
     * there is no single-record read here — a caller filters instead. Ordered by
     * invoice number: one invoice usually produces several link rows, and grouped
     * output is what the billing screens need.
     */
    async listInvoiceLinks({ filter, top, skip }) {
      const query = { $orderby: 'invoiceNo', $top: top };
      if (skip) query.$skip = skip;
      if (filter) query.$filter = filter;

      return bc.getAll('invoiceLinks', { query });
    },

    async listCashReceiptJournals({ filter, top, skip }) {
      const query = { $orderby: 'postingDate desc', $top: top };
      if (skip) query.$skip = skip;
      if (filter) query.$filter = filter;
      return bc.getAll('cashReceiptJournals', { query });
    },
  };
}
