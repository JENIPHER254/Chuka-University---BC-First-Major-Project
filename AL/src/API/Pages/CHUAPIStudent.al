
/// <summary>
/// Module 11. students (admitted) entity, read-only; admissions happen only
/// through the Dean-approval transaction.
/// </summary>
page 50188 "CHU API Student"
{
    PageType = API;
    Caption = 'Student';
    APIPublisher = 'chukauniversity';
    APIGroup = 'admissions';
    APIVersion = 'v1.0';
    EntityName = 'student';
    EntitySetName = 'students';
    SourceTable = "CHU Student";
    DelayedInsert = false;
    InsertAllowed = false;
    DeleteAllowed = false;
    ModifyAllowed = false;
    UsageCategory = None;
    ODataKeyFields = "No.";

    layout
    {
        area(Content)
        {
            repeater(Group)
            {
                field(no; Rec."No.") { }
                field(firstName; Rec."First Name") { }
                field(middleName; Rec."Middle Name") { }
                field(lastName; Rec."Last Name") { }
                field(dateOfBirth; Rec."Date of Birth") { }
                field(gender; Rec.Gender) { }
                field(nationalIdNo; Rec."National ID No.") { }
                field(email; Rec.Email) { }
                field(phoneNo; Rec."Phone No.") { }
                field(programmeCode; Rec."Programme Code") { }
                field(academicYearCode; Rec."Academic Year Code") { }
                field(customerNo; Rec."Customer No.") { }
                field(applicationNo; Rec."Application No.") { }
                field(admissionDate; Rec."Admission Date") { }
                field(blocked; Rec.Blocked) { }
            }
        }
    }
}
