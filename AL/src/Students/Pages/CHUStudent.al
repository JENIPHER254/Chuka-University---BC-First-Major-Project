
/// <summary>
/// Module 5. Student card; includes a navigation action to the underlying
/// standard Customer record so finance users can trace the business partner
/// without leaving the student context.
/// </summary>
page 50166 "CHU Student"
{
    Caption = 'Student';
    PageType = Card;
    SourceTable = Customer;
    UsageCategory = None;
    ApplicationArea = All;

    layout
    {
        area(Content)
        {
            group(General)
            {
                Caption = 'General';

                field("No."; Rec."No.")
                {
                    ApplicationArea = All;
                    ToolTip = 'Admission number; also used as the Customer No.';
                }
                field("First Name"; Rec."CHU First Name")
                {
                    ApplicationArea = All;
                    ToolTip = 'First name, preserved from the application.';
                }
                field("Middle Name"; Rec."CHU Middle Name")
                {
                    ApplicationArea = All;
                    ToolTip = 'Middle name, preserved from the application.';
                }
                field("Last Name"; Rec."CHU Last Name")
                {
                    ApplicationArea = All;
                    ToolTip = 'Last name, preserved from the application.';
                }
                field("Date of Birth"; Rec."CHU Date of Birth")
                {
                    ApplicationArea = All;
                    ToolTip = 'Date of birth.';
                }
                field(Gender; Rec."CHU Gender")
                {
                    ApplicationArea = All;
                    ToolTip = 'Gender.';
                }
                field("National ID No."; Rec."CHU National ID No.")
                {
                    ApplicationArea = All;
                    ToolTip = 'National identity number.';
                }
                field(Email; Rec."E-Mail")
                {
                    ApplicationArea = All;
                    ToolTip = 'Contact email.';
                }
                field("Phone No."; Rec."Phone No.")
                {
                    ApplicationArea = All;
                    ToolTip = 'Contact phone number.';
                }
                field(Blocked; Rec."CHU Student Blocked")
                {
                    ApplicationArea = All;
                    ToolTip = 'Blocked students cannot get new registrations or invoices.';
                }
            }
            group("Academic Details")
            {
                Caption = 'Academic Details';

                field("Programme Code"; Rec."CHU Programme Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Programme the student was admitted to.';
                }
                field("Academic Year Code"; Rec."CHU Academic Year Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Academic year of admission.';
                }
                field("Application No."; Rec."CHU Application No.")
                {
                    ApplicationArea = All;
                    ToolTip = 'The application this admission came from.';
                }
                field("Admission Date"; Rec."CHU Admission Date")
                {
                    ApplicationArea = All;
                    ToolTip = 'Date of admission.';
                }
            }
            group("Customer Link")
            {
                Caption = 'Customer';

                field("Customer No."; Rec."No.")
                {
                    ApplicationArea = All;
                    ToolTip = 'Standard Customer record that carries the student''s receivables.';
                }
            }
        }
    }

    actions
    {
        area(Navigation)
        {
            action(Customer)
            {
                ApplicationArea = All;
                Caption = 'Customer';
                Image = Customer;
                ToolTip = 'Open the student''s standard Customer card.';
                RunObject = page "Customer Card";
                RunPageLink = "No." = field("No.");
            }
        }
    }
}
