
/// <summary>
/// Module 2. Card for a CHU Programme. The Programme Units part link lines
/// to this record (SubPageLink) and UpdatePropagation=Both keeps the stage
/// validation fresh when "No. of Stages" changes above.
/// </summary>
page 50131 "CHU Programme"
{
    Caption = 'Programme';
    PageType = Card;
    SourceTable = "CHU Programme";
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
                    ToolTip = 'Short code identifying the programme, e.g. 101.';
                }
                field(Name; Rec.Name)
                {
                    ApplicationArea = All;
                    ToolTip = 'Full programme name as printed on admission letters.';
                }
                field("Qualification Level"; Rec."Qualification Level")
                {
                    ApplicationArea = All;
                    ToolTip = 'Qualification awarded on completion.';
                }
                field("No. of Stages"; Rec."No. of Stages")
                {
                    ApplicationArea = All;
                    ToolTip = 'Number of years/stages the programme runs. Cannot be lowered below the highest allocated stage.';
                }
                field(Blocked; Rec.Blocked)
                {
                    ApplicationArea = All;
                    ToolTip = 'Blocked programmes cannot be selected for new applications or registrations.';
                }
                field("Upfront Payment %"; Rec."Upfront Payment %")
                {
                    ApplicationArea = All;
                    ToolTip = 'Programme-specific payment threshold; 0 inherits the University Setup default.';
                }
            }
            part(Units; "CHU Programme Units")
            {
                ApplicationArea = All;
                Caption = 'Units';
                SubPageLink = "Programme Code" = field(Code);
                UpdatePropagation = Both;
            }
        }
    }
}
