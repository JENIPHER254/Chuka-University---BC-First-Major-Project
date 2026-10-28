
/// <summary>
/// Module 11. semesterRegistrations entity, read-only: registration happens
/// only through the registration codeunit, which runs the threshold and
/// eligibility gates.
/// </summary>
page 50189 "CHU API Registration"
{
    PageType = API;
    Caption = 'Student Registration';
    APIPublisher = 'chukauniversity';
    APIGroup = 'admissions';
    APIVersion = 'v1.0';
    EntityName = 'semesterRegistration';
    EntitySetName = 'semesterRegistrations';
    SourceTable = "CHU Student Registration";
    DelayedInsert = false;
    InsertAllowed = false;
    DeleteAllowed = false;
    ModifyAllowed = false;
    UsageCategory = None;
    ODataKeyFields = "Registration No.";

    layout
    {
        area(Content)
        {
            repeater(Group)
            {
                field(registrationNo; Rec."Registration No.") { }
                field(studentNo; Rec."Student No.") { }
                field(programmeCode; Rec."Programme Code") { }
                field(customerNo; Rec."Customer No.") { }
                field(semesterCode; Rec."Semester Code") { }
                field(registrationDate; Rec."Registration Date") { }
                field(status; Rec.Status) { }
                field(registeredBy; Rec."Registered By") { }
                field(registeredAt; Rec."Registered At") { }
            }
        }
    }
}
