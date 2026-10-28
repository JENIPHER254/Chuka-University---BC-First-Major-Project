
/// <summary>
/// Module 2. Many-to-many allocation between programmes and units, plus the
/// stage (study year) at which the unit is taught and whether taking it is
/// mandatory on that stage. Design points:
/// - The composite PK lets one unit be taught at two stages in one programme
///   while forbidding exact duplicate rows.
/// - Mandatory is a line-level fact here rather than a property of the Unit
///   or the Programme: the same unit can be an elective in one programme and
///   compulsory in another.
/// - Stage is validated against the programme's stage count; deleting the
///   programme or unit is blocked while allocations exist (their guards).
/// </summary>
table 50142 "CHU Programme Unit"
{
    Caption = 'Programme Unit';
    DataClassification = CustomerContent;
    LookupPageId = "CHU Programme Units List";

    fields
    {
        field(1; "Programme Code"; Code[10])
        {
            Caption = 'Programme Code';
            TableRelation = "CHU Programme";
        }
        field(2; "Unit Code"; Code[10])
        {
            Caption = 'Unit Code';
            TableRelation = "CHU Unit";
        }
        field(3; Stage; Integer)
        {
            Caption = 'Stage';
            MinValue = 1;

            trigger OnValidate()
            var
                Programme: Record "CHU Programme";
            begin
                // Get errors politely via TableRelation normally; the
                // TestField covers a direct insert path with a blank key.
                TestField("Programme Code");
                Programme.Get("Programme Code");
                if Stage > Programme."No. of Stages" then
                    Error('Stage %1 exceeds the %2 stages of programme %3.', Stage, Programme."No. of Stages", Programme.Code);
            end;
        }
        field(4; Mandatory; Boolean)
        {
            Caption = 'Mandatory';
            InitValue = true;
        }
        field(5; "Unit Name"; Text[100])
        {
            Caption = 'Unit Name';
            Editable = false;
            FieldClass = FlowField;
            CalcFormula = lookup("CHU Unit".Name where(Code = field("Unit Code")));
        }
    }

    keys
    {
        key(PK; "Programme Code", "Unit Code", Stage)
        {
            Clustered = true;
        }
        key(StageKey; "Programme Code", Stage)
        {
        }
        // Reverse lookups: which programmes use this unit (deletion guard).
        key(UnitKey; "Unit Code")
        {
        }
    }
}
