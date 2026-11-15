
/// <summary>
/// Module 11. unitRegistrations entity, read-only; unit registrations pass
/// through CHUKA Registration Management so payment thresholds apply.
/// </summary>
page 50190 "CHU API Unit Registration"
{
    PageType = API;
    Caption = 'Registered Unit';
    APIPublisher = 'chukauniversity';
    APIGroup = 'admissions';
    APIVersion = 'v1.0';
    EntityName = 'unitRegistration';
    EntitySetName = 'unitRegistrations';
    SourceTable = "CHU Registered Unit";
    DelayedInsert = false;
    InsertAllowed = false;
    DeleteAllowed = false;
    ModifyAllowed = false;
    UsageCategory = None;
    ODataKeyFields = "Registration No.", "Line No.";

    layout
    {
        area(Content)
        {
            repeater(Group)
            {
                field(registrationNo; Rec."Registration No.") { }
                field(lineNo; Rec."Line No.") { }
                field(unitCode; Rec."Unit Code") { }
                field(stage; Rec.Stage) { }
                field(mandatory; Rec.Mandatory) { }
                field(status; Rec.Status) { }
            }
        }
    }
}
