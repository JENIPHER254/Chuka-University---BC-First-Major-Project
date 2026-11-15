
/// <summary>
/// Module 7. Registration card with the registered units embedded. Header
/// status and audit fields are Editable=false — the commit path is the
/// Commit Registration action, which goes through Registration Management
/// and re-checks the payment threshold at that moment.
/// </summary>
page 50197 "CHU Student Registration"
{
    Caption = 'Student Registration';
    PageType = Card;
    SourceTable = "CHU Student Registration";
    UsageCategory = None;
    ApplicationArea = All;

    layout
    {
        area(Content)
        {
            group(General)
            {
                Caption = 'General';

                field("Registration No."; Rec."Registration No.")
                {
                    ApplicationArea = All;
                    ToolTip = 'Number from the university setup registration series.';
                }
                field("Student No."; Rec."Student No.")
                {
                    ApplicationArea = All;
                    ToolTip = 'Student being registered.';
                }
                field("Student Name"; Rec."Student Name")
                {
                    ApplicationArea = All;
                    ToolTip = 'Student name, looked up automatically.';
                }
                field("Programme Code"; Rec."Programme Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Programme, derived from the student record.';
                }
                field("Semester Code"; Rec."Semester Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Semester being registered for.';
                }
                field("Registration Date"; Rec."Registration Date")
                {
                    ApplicationArea = All;
                    ToolTip = 'Date the registration was opened.';
                }
                field(Status; Rec.Status)
                {
                    ApplicationArea = All;
                    Editable = false;
                    ToolTip = 'Open until the commit action completes all checks.';
                }
                field("Registered By"; Rec."Registered By")
                {
                    ApplicationArea = All;
                    Editable = false;
                    ToolTip = 'User who completed the registration.';
                }
                field("Registered At"; Rec."Registered At")
                {
                    ApplicationArea = All;
                    Editable = false;
                    ToolTip = 'When the registration was completed.';
                }
            }
            part(Units; "CHU Registered Units")
            {
                ApplicationArea = All;
                Caption = 'Units';
                SubPageLink = "Registration No." = field("Registration No.");
                UpdatePropagation = Both;
            }
        }
    }

    actions
    {
        area(Processing)
        {
            action("Commit Registration")
            {
                ApplicationArea = All;
                Caption = 'Commit Registration';
                Image = Approve;
                ToolTip = 'Complete the registration: rechecks the payment threshold and marks all units registered.';
                trigger OnAction()
                var
                    RegMgt: Codeunit "CHUKA Registration Management";
                begin
                    RegMgt.CommitRegistration(Rec."Registration No.");
                end;
            }
        }
    }
}
