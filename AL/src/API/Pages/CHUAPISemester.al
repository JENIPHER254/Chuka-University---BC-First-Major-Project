
/// <summary>
/// Module 11. semesters entity.
/// </summary>
page 50185 "CHU API Semester"
{
    PageType = API;
    Caption = 'Semester';
    APIPublisher = 'chukauniversity';
    APIGroup = 'admissions';
    APIVersion = 'v1.0';
    EntityName = 'semester';
    EntitySetName = 'semesters';
    SourceTable = "CHU Semester";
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
                field(academicYearCode; Rec."Academic Year Code") { }
                field(startDate; Rec."Start Date") { }
                field(endDate; Rec."End Date") { }
            }
        }
    }
}
