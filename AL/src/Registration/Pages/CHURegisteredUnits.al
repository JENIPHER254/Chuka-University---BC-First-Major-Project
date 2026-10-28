
/// <summary>
/// Module 7. ListPart with the unit lines of the open registration. Delayed
/// insert receives the header key from the SubPageLink; line insertions run
/// full validation in the line table's OnInsert, so unavailable units and
/// unpaid semesters fail right in the grid.
/// </summary>
page 50199 "CHU Registered Units"
{
    Caption = 'Registered Units';
    PageType = ListPart;
    SourceTable = "CHU Registered Unit";
    DelayedInsert = true;
    UsageCategory = None;
    ApplicationArea = All;

    layout
    {
        area(Content)
        {
            repeater(Units)
            {
                field("Unit Code"; Rec."Unit Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Unit to register; must belong to the student''s programme.';
                }
                field("Unit Name"; Rec."Unit Name")
                {
                    ApplicationArea = All;
                    Editable = false;
                    ToolTip = 'Unit name, looked up automatically.';
                }
                field(Stage; Rec.Stage)
                {
                    ApplicationArea = All;
                    ToolTip = 'Study stage the unit is taken at; must match the programme allocation.';
                }
                field(Mandatory; Rec.Mandatory)
                {
                    ApplicationArea = All;
                    Editable = false;
                    ToolTip = 'Snapshot of whether the unit is mandatory on that stage.';
                }
                field(Status; Rec.Status)
                {
                    ApplicationArea = All;
                    Editable = false;
                    ToolTip = 'Follows the header commit.';
                }
            }
        }
    }
}
