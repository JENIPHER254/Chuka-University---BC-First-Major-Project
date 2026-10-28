
/// <summary>
/// Module 2. Card for a CHU Semester.
/// </summary>
page 50138 "CHU Semester"
{
    Caption = 'Semester';
    PageType = Card;
    SourceTable = "CHU Semester";
    UsageCategory = None;
    ApplicationArea = All;

    layout
    {
        area(Content)
        {
            group(General)
            {
                Caption = 'General';

                field("Code"; Rec."Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Semester code, e.g. 2025/26-1.';
                }
                field(Description; Rec.Description)
                {
                    ApplicationArea = All;
                    ToolTip = 'Descriptive text for the semester.';
                }
                field("Academic Year Code"; Rec."Academic Year Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Academic year this semester belongs to.';
                }
                field("Start Date"; Rec."Start Date")
                {
                    ApplicationArea = All;
                    ToolTip = 'First day of the semester. Cannot be after the end date.';
                }
                field("End Date"; Rec."End Date")
                {
                    ApplicationArea = All;
                    ToolTip = 'Last day of the semester. Cannot precede the start date.';
                }
            }
        }
    }
}
