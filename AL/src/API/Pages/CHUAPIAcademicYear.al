
/// <summary>
/// Module 11. academicYears entity.
/// </summary>
page 50184 "CHU API Academic Year"
{
    PageType = API;
    Caption = 'Academic Year';
    APIPublisher = 'chukauniversity';
    APIGroup = 'admissions';
    APIVersion = 'v1.0';
    EntityName = 'academicYear';
    EntitySetName = 'academicYears';
    SourceTable = "CHU Academic Year";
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
                field(description; Rec.Description) { }
                field(startDate; Rec."Start Date") { }
                field(endDate; Rec."End Date") { }
            }
        }
    }
}
