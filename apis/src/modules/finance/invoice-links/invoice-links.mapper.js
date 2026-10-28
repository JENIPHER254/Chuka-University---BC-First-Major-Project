import {
  invalidRecord,
  mapList,
  optionalDate,
  optionalText,
  requireBoolean,
  requireNumber,
  requireText,
} from '../../../shared/utils/mapping.js';

/**
 * AL API page 50192 (`invoiceLinks`).
 *
 * These rows are the audit trail AL writes when it generates an invoice: one row
 * per charge billed into an invoice. They are read-only from the outside and are
 * the correct source for "what has this student been billed", instead of guessing
 * from posted sales invoices.
 *
 * The AL field was misspelled `semestereCode` until page 50192 was corrected, so
 * both spellings are read: `semesterCode` is the real property now, and
 * `semestereCode` is tolerated so this endpoint keeps working against an instance
 * still running the older extension.
 */
const LABEL = 'invoice link';

export function toInvoiceLink(record) {
  if (!record || typeof record !== 'object') {
    throw invalidRecord(LABEL, 'record is not an object', record);
  }

  const semesterCode =
    optionalText(record, 'semesterCode') ?? optionalText(record, 'semestereCode');
  if (!semesterCode) {
    throw invalidRecord(LABEL, 'semesterCode is missing', record);
  }

  return {
    studentNo: requireText(record, 'studentNo', LABEL),
    chargeCode: requireText(record, 'chargeCode', LABEL),
    semesterCode,
    invoiceNo: requireText(record, 'invoiceNo', LABEL),
    amount: requireNumber(record, 'amount', LABEL),
    invoiceDate: optionalDate(record, 'invoiceDate', LABEL),
    credited: requireBoolean(record, 'credited', LABEL),
    creditMemoNo: optionalText(record, 'creditMemoNo'),
  };
}

export function toInvoiceLinkList(records) {
  return mapList(records, toInvoiceLink, 'invoice links');
}
