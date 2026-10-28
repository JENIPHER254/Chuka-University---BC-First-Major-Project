
/// <summary>
/// Module 11. units entity.
/// </summary>
page 50186 "CHU API Unit"
{
    PageType = API;
    Caption = 'Unit';
    APIPublisher = 'chukauniversity';
    APIGroup = 'admissions';
    APIVersion = 'v1.0';
    EntityName = 'unit';
    EntitySetName = 'units';
    SourceTable = "CHU Unit";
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
                field(creditHours; Rec."Credit Hours") { }
                field(blocked; Rec.Blocked) { }
            }
        }
    }
}
