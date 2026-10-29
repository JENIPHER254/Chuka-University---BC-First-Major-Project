/// <summary>Read-only application-fee Cash Receipt Journal lines.</summary>
page 50163 "CHU API Cash Receipt Journal"
{
    PageType = API;
    Caption = 'Cash Receipt Journal';
    APIPublisher = 'chukauniversity';
    APIGroup = 'admissions';
    APIVersion = 'v1.0';
    EntityName = 'cashReceiptJournal';
    EntitySetName = 'cashReceiptJournals';
    SourceTable = "Gen. Journal Line";
    SourceTableView = where("CHU Payment Code" = filter(<> ''));
    DelayedInsert = false;
    InsertAllowed = false;
    DeleteAllowed = false;
    ModifyAllowed = false;
    UsageCategory = None;
    ODataKeyFields = SystemId;

    layout
    {
        area(Content)
        {
            repeater(Group)
            {
                field(id; Rec.SystemId) { }
                field(journalTemplateName; Rec."Journal Template Name") { }
                field(journalBatchName; Rec."Journal Batch Name") { }
                field(lineNo; Rec."Line No.") { }
                field(postingDate; Rec."Posting Date") { }
                field(documentType; Rec."Document Type") { }
                field(documentNo; Rec."Document No.") { }
                field(accountType; Rec."Account Type") { }
                field(accountNo; Rec."Account No.") { }
                field(description; Rec.Description) { }
                field(amount; Rec.Amount) { }
                field(amountLcy; Rec."Amount (LCY)") { }
                field(balAccountType; Rec."Bal. Account Type") { }
                field(balAccountNo; Rec."Bal. Account No.") { }
                field(applied; Rec."Applies-to Doc. No." <> '') { }
                field(appliesToDocType; Rec."Applies-to Doc. Type") { }
                field(appliesToDocNo; Rec."Applies-to Doc. No.") { }
                field(correction; Rec.Correction) { }
                field(departmentCode; Rec."CHU Department Code") { }
                field(programmeCode; Rec."CHU Programme Code") { }
                field(applicationNo; Rec."CHU Application No.") { }
                field(paymentCode; Rec."CHU Payment Code") { }
            }
        }
    }
}
