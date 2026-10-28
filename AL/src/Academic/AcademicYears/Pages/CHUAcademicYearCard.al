
/// <summary>
/// Module 2. Card for a CHU Academic Year.
/// </summary>
page 50135 "CHU Academic Year"
{
    Caption = 'Academic Year';
    PageType = Card;
    SourceTable = "CHU Academic Year";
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
                    ToolTip = 'First day of the academic year. Must not be after the end date.';
                }
                field("End Date"; Rec."End Date")
                {
                    ApplicationArea = All;
                    ToolTip = 'Last day of the academic year. Cannot precede the start date.';
                }
            }
        }
    }
}
