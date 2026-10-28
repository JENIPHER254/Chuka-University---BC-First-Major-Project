
/// <summary>
/// Module 3. Editable list of applications; Lookup/DrillDown target.
/// </summary>
page 50152 "CHU Application List"
{
    Caption = 'Student Applications';
    PageType = List;
    SourceTable = "CHU Application";
    Editable = false;
    UsageCategory = Lists;
    ApplicationArea = All;

    layout
    {
        area(Content)
        {
            repeater(Applications)
            {
                field("Application No."; Rec."Application No.")
                {
                    ApplicationArea = All;
                    ToolTip = 'Application number.';
                }
                field("First Name"; Rec."First Name")
                {
                    ApplicationArea = All;
                    ToolTip = 'Applicant first name.';
                }
                field("Last Name"; Rec."Last Name")
                {
                    ApplicationArea = All;
                    ToolTip = 'Applicant last name.';
                }
                field("Programme Code"; Rec."Programme Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Programme applied for.';
                }
                field("Academic Year Code"; Rec."Academic Year Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Academic year of admission sought.';
                }
                field("Application Date"; Rec."Application Date")
                {
                    ApplicationArea = All;
                    ToolTip = 'Date the application was entered.';
                }
                field("Application Fee Status"; Rec."Application Fee Status")
                {
                    ApplicationArea = All;
                    ToolTip = 'Fee status.';
                }
                field(Status; Rec.Status)
                {
                    ApplicationArea = All;
                    ToolTip = 'Workflow status.';
                }
            }
        }
    }
}
