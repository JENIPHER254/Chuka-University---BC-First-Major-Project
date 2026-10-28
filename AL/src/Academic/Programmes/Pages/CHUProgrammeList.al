
/// <summary>
/// Module 2. Editable list of programmes; also the Lookup/DrillDown target
/// declared on the CHU Programme table so other objects can pick a record.
/// </summary>
page 50132 "CHU Programme List"
{
    Caption = 'Programmes';
    PageType = List;
    SourceTable = "CHU Programme";
    Editable = true;
    UsageCategory = Lists;
    ApplicationArea = All;

    layout
    {
        area(Content)
        {
            repeater(Programmes)
            {
                field("Code"; Rec."Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Short code identifying the programme.';
                }
                field(Name; Rec.Name)
                {
                    ApplicationArea = All;
                    ToolTip = 'Full programme name.';
                }
                field("Qualification Level"; Rec."Qualification Level")
                {
                    ApplicationArea = All;
                    ToolTip = 'Qualification awarded on completion.';
                }
                field("No. of Stages"; Rec."No. of Stages")
                {
                    ApplicationArea = All;
                    ToolTip = 'Number of years/stages the programme runs.';
                }
                field(Blocked; Rec.Blocked)
                {
                    ApplicationArea = All;
                    ToolTip = 'Blocked programmes cannot be selected for new applications or registrations.';
                }
            }
        }
    }
}
