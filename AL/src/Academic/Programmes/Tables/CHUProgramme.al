
/// <summary>
/// Module 2. Academic programme master data:chs the qualification being
/// applied for. Every application (Module 3), programme-unit allocation and
/// registration (Module 7) references a row here.
/// Codes are user-assigned (e.g. 101 for BSC) rather than number-series
/// generated because academic programmes are few, stable and referenced
/// everywhere - auto-numbering them adds no value.
/// Deletion is blocked while programme-unit allocations exist; the same
/// guard pattern extends to applications/registrations when those modules
/// ship (Module 2 rules: never orphan referenced master data).
/// </summary>
table 50130 "CHU Programme"
{
    Caption = 'Programme';
    DataClassification = CustomerContent;
    LookupPageId = "CHU Programme List";
    DrillDownPageId = "CHU Programme List";

    fields
    {
        field(1; "Code"; Code[10])
        {
            Caption = 'Code';
            DataClassification = CustomerContent;
            NotBlank = true;
        }
        field(2; Name; Text[100])
        {
            Caption = 'Name';
            DataClassification = CustomerContent;
        }
        field(3; "Qualification Level"; Enum "CHU Qualification Level")
        {
            Caption = 'Qualification Level';
        }
        field(4; "No. of Stages"; Integer)
        {
            Caption = 'No. of Stages';
            InitValue = 4;
            MinValue = 1;
            Description = 'Years/stages the programme runs; bounds allowed Stage values on allocations.';

            trigger OnValidate()
            var
                ProgUnit: Record "CHU Programme Unit";
            begin
                // Learnt-stage allocations must survive a change to the stage
                // count; FindLast on the stage-ordered key finds the highest.
                ProgUnit.SetRange("Programme Code", Code);
                ProgUnit.SetCurrentKey(Stage);
                if ProgUnit.FindLast() then
                    if ProgUnit.Stage > Rec."No. of Stages" then
                        Error('You cannot reduce programme %1 to %2 stages: units are allocated in stage %3. Remove those allocations first.', Code, Rec."No. of Stages", ProgUnit.Stage);
            end;
        }
        field(5; Blocked; Boolean)
        {
            Caption = 'Blocked';
            Description = 'Blocked programmes cannot be selected for new applications or registrations; existing records are unaffected.';
        }
        field(6; "Upfront Payment %"; Integer)
        {
            Caption = 'Upfront Payment %';
            MinValue = 0;
            MaxValue = 100;
            Description = 'Programme-specific payment threshold for unit registration; 0 (default) inherits the University Setup default.';
        }
        field(7; "Programme Amount"; Decimal)
        {
            Caption = 'Programme Amount';
            DataClassification = CustomerContent;
            MinValue = 0;
            Description = 'Programme fee amount used for billing and reporting.';
        }
    }

    keys
    {
        key(PK; "Code")
        {
            Clustered = true;
        }
    }

    trigger OnDelete()
    var
        ProgUnit: Record "CHU Programme Unit";
    begin
        // Referenced master data must not be lost: applications (Module 3)
        // will add their own check against the same policy.
        ProgUnit.SetRange("Programme Code", Code);
        if not ProgUnit.IsEmpty() then
            Error('You cannot delete programme %1 while it has units allocated. Delete the unit allocations first.', Code);
    end;
}
