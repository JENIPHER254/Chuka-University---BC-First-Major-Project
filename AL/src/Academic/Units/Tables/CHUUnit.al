
/// <summary>
/// Module 2. Academic unit (course). Units are global library data: course
/// codes like "CIT 201" are university-wide, and the same unit can sit in
/// many programmes at different stages - that many-to-many lives in
/// CHU Programme Unit (50142), not here.
/// Blocked units stay on existing allocations and registrations but cannot
/// be newly registered; deleting is blocked while any programme allocates
/// the unit.
/// </summary>
table 50139 "CHU Unit"
{
    Caption = 'Unit';
    DataClassification = CustomerContent;
    LookupPageId = "CHU Unit List";
    DrillDownPageId = "CHU Unit List";

    fields
    {
        field(1; "Code"; Code[10])
        {
            Caption = 'Unit Code';
            DataClassification = CustomerContent;
            NotBlank = true;
        }
        field(2; Name; Text[100])
        {
            Caption = 'Name';
            DataClassification = CustomerContent;
        }
        field(3; "Credit Hours"; Decimal)
        {
            Caption = 'Credit Hours';
            DecimalPlaces = 0 : 2;
            MinValue = 0;
        }
        field(4; Blocked; Boolean)
        {
            Caption = 'Blocked';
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
        ProgUnit.SetRange("Unit Code", Code);
        if not ProgUnit.IsEmpty() then
            Error('You cannot delete unit %1 while programmes allocate it. Remove those allocations first.', Code);
    end;
}
