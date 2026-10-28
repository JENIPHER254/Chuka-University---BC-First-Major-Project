
/// <summary>
/// Module 2. Editable list of units.
/// </summary>
page 50140 "CHU Unit List"
{
    Caption = 'Units';
    PageType = List;
    SourceTable = "CHU Unit";
    Editable = true;
    UsageCategory = Lists;
    ApplicationArea = All;

    layout
    {
        area(Content)
        {
            repeater(Units)
            {
                field("Code"; Rec."Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'University-wide unit code.';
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
                    ToolTip = 'Blocked units cannot be newly registered.';
                }
            }
        }
    }
}
