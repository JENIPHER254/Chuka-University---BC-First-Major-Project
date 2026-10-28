
/// <summary>
/// Module 2. Standalone list of all programme-unit allocations across every
/// programme. This is the Lookup target declared on the CHU Programme Unit
/// table, and the administrative view for cross-programme questions such as
/// "who uses this unit?" before deleting it.
/// </summary>
page 50144 "CHU Programme Units List"
{
    Caption = 'Programme Units';
    PageType = List;
    SourceTable = "CHU Programme Unit";
    Editable = true;
    UsageCategory = Lists;
    ApplicationArea = All;

    layout
    {
        area(Content)
        {
            repeater(Allocations)
            {
                field("Programme Code"; Rec."Programme Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Programme the unit is allocated to.';
                }
                field("Unit Code"; Rec."Unit Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Allocated unit.';
                }
                field("Unit Name"; Rec."Unit Name")
                {
                    ApplicationArea = All;
                    Editable = false;
                    ToolTip = 'Name of the unit, looked up automatically.';
                }
                field(Stage; Rec.Stage)
                {
                    ApplicationArea = All;
                    ToolTip = 'Study year/stage at which the unit is taught.';
                }
                field(Mandatory; Rec.Mandatory)
                {
                    ApplicationArea = All;
                    ToolTip = 'Mandatory unit on this stage.';
                }
            }
        }
    }
}
