
/// <summary>
/// Module 7. Cross-registration view of registered units; Lookup target of
/// the line table and the data source for the Unit Registration report.
/// </summary>
page 50146 "CHU Registered Units List"
{
    Caption = 'Registered Units';
    PageType = List;
    SourceTable = "CHU Registered Unit";
    Editable = false;
    UsageCategory = Lists;
    ApplicationArea = All;

    layout
    {
        area(Content)
        {
            repeater(Units)
            {
                field("Registration No."; Rec."Registration No.")
                {
                    ApplicationArea = All;
                    ToolTip = 'The registration the unit belongs to.';
                }
                field("Line No."; Rec."Line No.")
                {
                    ApplicationArea = All;
                    ToolTip = 'Line number.';
                }
                field("Unit Code"; Rec."Unit Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Registered unit.';
                }
                field("Unit Name"; Rec."Unit Name")
                {
                    ApplicationArea = All;
                    ToolTip = 'Unit name.';
                }
                field(Stage; Rec.Stage)
                {
                    ApplicationArea = All;
                    ToolTip = 'Stage the unit is taken at.';
                }
                field(Status; Rec.Status)
                {
                    ApplicationArea = All;
                    ToolTip = 'Registration status of the unit.';
                }
            }
        }
    }
}
