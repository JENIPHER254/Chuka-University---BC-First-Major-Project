
/// <summary>
/// Module 2. Card for a CHU Unit.
/// </summary>
page 50141 "CHU Unit"
{
    Caption = 'Unit';
    PageType = Card;
    SourceTable = "CHU Unit";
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
                    ToolTip = 'University-wide unit code, e.g. CIT 201.';
                }
                field(Name; Rec.Name)
                {
                    ApplicationArea = All;
                    ToolTip = 'Unit name.';
                }
                field("Credit Hours"; Rec."Credit Hours")
                {
                    ApplicationArea = All;
                    ToolTip = 'Credit weight of the unit.';
                }
                field(Blocked; Rec.Blocked)
                {
                    ApplicationArea = All;
                    ToolTip = 'Blocked units cannot be newly registered; existing registrations are unaffected.';
                }
            }
        }
    }
}
