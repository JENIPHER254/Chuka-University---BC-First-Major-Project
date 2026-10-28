
/// <summary>
/// Module 11. studentCharges entity — CRUD-style master data access.
/// </summary>
page 50191 "CHU API Charge"
{
    PageType = API;
    Caption = 'Student Charge';
    APIPublisher = 'chukauniversity';
    APIGroup = 'admissions';
    APIVersion = 'v1.0';
    EntityName = 'studentCharge';
    EntitySetName = 'studentCharges';
    SourceTable = "CHU Charge";
    DelayedInsert = true;
    UsageCategory = None;
    ODataKeyFields = "Charge Code";

    layout
    {
        area(Content)
        {
            repeater(Group)
            {
                field(chargeCode; Rec."Charge Code") { }
                field(description; Rec.Description) { }
                field(accountType; Rec."Account Type") { }
                field(accountNo; Rec."Account No.") { }
                field(amount; Rec.Amount) { }
                field(programmeCode; Rec."Programme Code") { }
                field(stage; Rec.Stage) { }
                field(semesterCode; Rec."Semester Code") { }
                field(mandatory; Rec.Mandatory) { }
                field(vatProdPostingGroup; Rec."VAT Prod. Posting Group") { }
            }
        }
    }
}
