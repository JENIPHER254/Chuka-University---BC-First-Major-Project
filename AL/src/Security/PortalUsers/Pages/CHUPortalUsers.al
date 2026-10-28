/// <summary>
/// Module 12. The BC-side list of portal accounts — the equivalent of the
/// portal's User Management table. This is where an administrator creates the
/// first portal account and where every later account is inspected.
///
/// Password material is deliberately not shown or editable here: a password is
/// only ever set through the portal (reset/change) or the one-off bootstrap
/// script on the API host, which hashes it before writing.
/// </summary>
page 50177 "CHU Portal Users"
{
    PageType = List;
    SourceTable = "CHU Portal User";
    Caption = 'Portal Users';
    UsageCategory = Lists;
    ApplicationArea = All;
    Editable = true;

    layout
    {
        area(Content)
        {
            repeater(Group)
            {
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
                field(Active; Rec.Active)
                {
                    ApplicationArea = All;
                }
                field("Customer No."; Rec."Customer No.")
                {
                    ApplicationArea = All;
                }
                field("Password Changed At"; Rec."Password Changed At")
                {
                    ApplicationArea = All;
                }
                field("Last Login At"; Rec."Last Login At")
                {
                    ApplicationArea = All;
                }
            }
        }
    }
}
