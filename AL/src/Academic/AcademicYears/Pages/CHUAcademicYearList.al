
/// <summary>
/// Module 2. Editable list of academic years.
/// </summary>
page 50134 "CHU Academic Year List"
{
    Caption = 'Academic Years';
    PageType = List;
    SourceTable = "CHU Academic Year";
    Editable = true;
    UsageCategory = Lists;
    ApplicationArea = All;

    layout
    {
        area(Content)
        {
            repeater(AcademicYears)
            {
                field("Code"; Rec."Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Academic year code, e.g. 2025/2026.';
                }
                field(Description; Rec.Description)
                {
                    ApplicationArea = All;
                    ToolTip = 'Descriptive text for the academic year.';
                }
                field("Start Date"; Rec."Start Date")
                {
                    ApplicationArea = All;
                    ToolTip = 'First day of the academic year.';
                }
                field("End Date"; Rec."End Date")
                {
                    ApplicationArea = All;
                    ToolTip = 'Last day of the academic year.';
                }
            }
        }
    }
}
