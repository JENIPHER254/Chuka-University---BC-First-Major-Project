/// <summary>
/// Module 12. Card for one portal account: the fields the existing web UI owns
/// (name, email, role, department/faculty, phone, status) plus the customer link
/// for student accounts.
///
/// There is no password field on purpose. BC stores only the scrypt hash, which it
/// cannot produce or verify, so presenting an editable password box here would
/// either store a plaintext password or write a value that can never authenticate.
/// </summary>
page 50178 "CHU Portal User Card"
{
    PageType = Card;
    SourceTable = "CHU Portal User";
    Caption = 'Portal User';
    UsageCategory = None;
    ApplicationArea = All;
    Editable = true;

    layout
    {
        area(Content)
        {
            group(General)
            {
                Caption = 'General';

                field(Email; Rec.Email)
                {
                    ApplicationArea = All;
                }
                field(Name; Rec.Name)
                {
                    ApplicationArea = All;
                }
                field(Role; Rec.Role)
                {
                    ApplicationArea = All;
                }
                field(Active; Rec.Active)
                {
                    ApplicationArea = All;
                }
                field(Department; Rec.Department)
                {
                    ApplicationArea = All;
                }
                field(Faculty; Rec.Faculty)
                {
                    ApplicationArea = All;
                }
                field("Phone No."; Rec."Phone No.")
                {
                    ApplicationArea = All;
                }
                field("Customer No."; Rec."Customer No.")
                {
                    ApplicationArea = All;
                }
            }
            group(Credentials)
            {
                Caption = 'Credentials';

                field("Password Changed At"; Rec."Password Changed At")
                {
                    ApplicationArea = All;
                    Editable = false;
                }
                field("Token Version"; Rec."Token Version")
                {
                    ApplicationArea = All;
                    Editable = false;
                }
                field("Last Login At"; Rec."Last Login At")
                {
                    ApplicationArea = All;
                    Editable = false;
                }
            }
        }
    }
}
