
/// <summary>
/// Module 7. Editable-for-setup list of semester registrations.
/// </summary>
page 50198 "CHU Student Registration List"
{
    Caption = 'Student Registrations';
    PageType = List;
    SourceTable = "CHU Student Registration";
    Editable = false;
    UsageCategory = Lists;
    ApplicationArea = All;

    layout
    {
        area(Content)
        {
            repeater(Registrations)
            {
                field("Registration No."; Rec."Registration No.")
                {
                    ApplicationArea = All;
                    ToolTip = 'Registration number.';
                }
                field("Student No."; Rec."Student No.")
                {
                    ApplicationArea = All;
                    ToolTip = 'Student.';
                }
                field("Student Name"; Rec."Student Name")
                {
                    ApplicationArea = All;
                    ToolTip = 'Student name.';
                }
                field("Programme Code"; Rec."Programme Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Programme.';
                }
                field("Semester Code"; Rec."Semester Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Semester.';
                }
                field("Registration Date"; Rec."Registration Date")
                {
                    ApplicationArea = All;
                    ToolTip = 'Registration date.';
                }
                field(Status; Rec.Status)
                {
                    ApplicationArea = All;
                    ToolTip = 'Open until completed; Registered afterwards.';
                }
                field("Registered By"; Rec."Registered By")
                {
                    ApplicationArea = All;
                    ToolTip = 'User who completed the registration.';
                }
            }
        }
    }
}
