import { invalidRecord, mapList, optionalDate, optionalText, requireNumber, requireText } from '../../../shared/utils/mapping.js';

const LABEL = 'cash receipt journal line';

export function toCashReceiptJournal(record) {
  if (!record || typeof record !== 'object') throw invalidRecord(LABEL, 'record is not an object', record);
  return {
    id: requireText(record, 'id', LABEL),
    journalTemplateName: optionalText(record, 'journalTemplateName'),
    journalBatchName: optionalText(record, 'journalBatchName'),
    lineNo: record.lineNo == null ? null : Number(record.lineNo),
    postingDate: optionalDate(record, 'postingDate', LABEL),
    documentType: optionalText(record, 'documentType'),
    documentNo: optionalText(record, 'documentNo'),
    accountType: optionalText(record, 'accountType'),
    accountNo: optionalText(record, 'accountNo'),
    description: optionalText(record, 'description'),
    amount: requireNumber(record, 'amount', LABEL),
    amountLcy: record.amountLcy == null ? null : Number(record.amountLcy),
    balAccountType: optionalText(record, 'balAccountType'),
    balAccountNo: optionalText(record, 'balAccountNo'),
    applied: record.applied === true,
    appliesToDocType: optionalText(record, 'appliesToDocType'),
    appliesToDocNo: optionalText(record, 'appliesToDocNo'),
    correction: record.correction === true,
    departmentCode: optionalText(record, 'departmentCode'),
    programmeCode: optionalText(record, 'programmeCode'),
    applicationNo: optionalText(record, 'applicationNo'),
    paymentCode: optionalText(record, 'paymentCode'),
  };
}

export function toCashReceiptJournalList(records) {
  return mapList(records, toCashReceiptJournal, 'cash receipt journal lines');
}
