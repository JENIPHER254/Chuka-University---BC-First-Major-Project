
/// <summary>
/// Module 5. Editable list of students.
/// </summary>
page 50167 "CHU Student List"
{
    Caption = 'Students';
    PageType = List;
    SourceTable = Customer;
    Editable = false;
    UsageCategory = Lists;
    ApplicationArea = All;

    layout
    {
        area(Content)
        {
            repeater(Students)
            {
                field("No."; Rec."No.")
                {
                    ApplicationArea = All;
                    ToolTip = 'Admission number.';
                }
                field("First Name"; Rec."CHU First Name")
                {
                    ApplicationArea = All;
                    ToolTip = 'First name.';
                }
                field("Last Name"; Rec."CHU Last Name")
                {
                    ApplicationArea = All;
                    ToolTip = 'Last name.';
                }
                field("Programme Code"; Rec."CHU Programme Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Programme.';
                }
                field("Academic Year Code"; Rec."CHU Academic Year Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Academic year of admission.';
                }
                field("Customer No."; Rec."No.")
                {
                    ApplicationArea = All;
                    ToolTip = 'Linked Customer record.';
                }
                field("Admission Date"; Rec."CHU Admission Date")
                {
                    ApplicationArea = All;
                    ToolTip = 'Date of admission.';
                }
                field(Blocked; Rec."CHU Student Blocked")
                {
                    ApplicationArea = All;
                    ToolTip = 'Blocked students cannot get new registrations or invoices.';
                }
            }
        }
    }
}
