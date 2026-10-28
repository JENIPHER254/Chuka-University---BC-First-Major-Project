
/// <summary>
/// Module 6. Charge card. The Account No. control points at the account
/// relation matching the chosen Account Type (the conditional TableRelation
/// on the field drives the lookup window), so there is no page-side type
/// switching to maintain.
/// </summary>
page 50181 "CHU Charge"
{
    Caption = 'Student Charge';
    PageType = Card;
    SourceTable = "CHU Charge";
    UsageCategory = None;
    ApplicationArea = All;

    layout
    {
        area(Content)
        {
            group(General)
            {
                Caption = 'General';

                field("Charge Code"; Rec."Charge Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Unique charge code, e.g. TUITION01.';
                }
                field(Description; Rec.Description)
                {
                    ApplicationArea = All;
                    ToolTip = 'Description printed on the invoice line.';
                }
                field(Amount; Rec.Amount)
                {
                    ApplicationArea = All;
                    ToolTip = 'Amount billed per student per eligible registration.';
                }
                field(Mandatory; Rec.Mandatory)
                {
                    ApplicationArea = All;
                    ToolTip = 'Marks charges that every applicable student must be invoiced for.';
                }
            }
            group("Account")
            {
                Caption = 'Account';

                field("Account Type"; Rec."Account Type")
                {
                    ApplicationArea = All;
                    ToolTip = 'What this charge bills against: a G/L account (no inventory) or an item.';
                }
                field("Account No."; Rec."Account No.")
                {
                    ApplicationArea = All;
                    ToolTip = 'Account or item to place on the invoice line. Relation follows the account type.';
                }
                field("VAT Prod. Posting Group"; Rec."VAT Prod. Posting Group")
                {
                    ApplicationArea = All;
                    ToolTip = 'VAT product posting group for the invoice line; VAT treatment comes from the standard VAT Posting Setup.';
                }
            }
            group(Scoping)
            {
                Caption = 'Applies To';

                field("Programme Code"; Rec."Programme Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Restrict the charge to one programme; leave empty for all programmes.';
                }
                field(Stage; Rec.Stage)
                {
                    ApplicationArea = All;
                    ToolTip = 'Restrict the charge to one stage; 0 = all stages.';
                }
                field("Semester Code"; Rec."Semester Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Restrict the charge to one semester; leave empty for all semesters.';
                }
            }
        }
    }
}
