
/// <summary>
/// Module 11. API page exposing academic programmes for CRUD-style access
/// (publisher chukauniversity, group admissions, v1.0). Master data may be
/// maintained through the API; business records' writes go through the
/// operations codeunit instead.
/// </summary>
page 50183 "CHU API Programme"
{
    PageType = API;
    Caption = 'Programme';
    APIPublisher = 'chukauniversity';
    APIGroup = 'admissions';
    APIVersion = 'v1.0';
    EntityName = 'programme';
    EntitySetName = 'programmes';
    SourceTable = "CHU Programme";
    DelayedInsert = true;
    UsageCategory = None;
    ODataKeyFields = "Code";

    layout
    {
        area(Content)
        {
            repeater(Group)
            {
                field(code; Rec."Code") { }
                field(name; Rec.Name) { }
                field(qualificationLevel; Rec."Qualification Level") { }
                field(noOfStages; Rec."No. of Stages") { }
                field(blocked; Rec.Blocked) { }
                field(upfrontPaymentPct; Rec."Upfront Payment %") { }
            }
        }
    }
}
