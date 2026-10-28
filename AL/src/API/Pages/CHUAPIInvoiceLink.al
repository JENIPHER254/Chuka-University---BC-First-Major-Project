
/// <summary>
/// Module 11. invoiceLinks entity, read-only: the Node layer reads billing
/// references here instead of inferring them from posted invoices.
/// </summary>
page 50192 "CHU API Invoice Link"
{
    PageType = API;
    Caption = 'Student Invoice Link';
    APIPublisher = 'chukauniversity';
    APIGroup = 'admissions';
    APIVersion = 'v1.0';
    EntityName = 'invoiceLink';
    EntitySetName = 'invoiceLinks';
    SourceTable = "CHU Invoice Link";
    DelayedInsert = false;
    InsertAllowed = false;
    DeleteAllowed = false;
    ModifyAllowed = false;
    UsageCategory = None;
    ODataKeyFields = "Student No.", "Charge Code", "Semester Code", "Invoice No.";

    layout
    {
        area(Content)
        {
            repeater(Group)
            {
                field(studentNo; Rec."Student No.") { }
                field(chargeCode; Rec."Charge Code") { }
                field(semestereCode; Rec."Semester Code") { }
                field(invoiceNo; Rec."Invoice No.") { }
                field(amount; Rec.Amount) { }
                field(invoiceDate; Rec."Invoice Date") { }
                field(credited; Rec."Credited") { }
                field(creditMemoNo; Rec."Credit Memo No.") { }
            }
        }
    }
}
