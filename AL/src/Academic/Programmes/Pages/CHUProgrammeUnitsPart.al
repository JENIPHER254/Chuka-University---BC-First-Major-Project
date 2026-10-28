
/// <summary>
/// Module 2. ListPart showing the units allocated to the open programme
/// (filter comes from the card's SubPageLink, so "Programme Code" is not
/// shown as a column). DelayedInsert lets a fresh row receive the programme
/// code from the link before anything is validated or written.
/// </summary>
page 50143 "CHU Programme Units"
{
    Caption = 'Programme Units';
    PageType = ListPart;
    SourceTable = "CHU Programme Unit";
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
                    ToolTip = 'Unit allocated to this programme, chosen from the unit list.';
                }
                field("Unit Name"; Rec."Unit Name")
                {
                    ApplicationArea = All;
                    Editable = false;
                    ToolTip = 'Name of the unit, looked up automatically from CHU Unit.';
                }
                field(Stage; Rec.Stage)
                {
                    ApplicationArea = All;
                    ToolTip = 'Study year/stage at which the unit is taught. Validated against the programme''s stage count.';
                }
                field(Mandatory; Rec.Mandatory)
                {
                    ApplicationArea = All;
                    ToolTip = 'Mandatory units must be registered on this stage; cleared marks an elective.';
                }
            }
        }
    }
}
