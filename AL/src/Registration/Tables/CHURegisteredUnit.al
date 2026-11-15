
/// <summary>
/// Module 7. Registered unit line under a semester registration header.
/// The table-level OnInsert path runs the SAME validations as the
/// registration codeunit (via Registration Management), so a UI insert
/// through the ListPart can never bypass the unit-in-programme, blocked,
/// duplicate or payment-threshold checks. Status changes to Registered with
/// the header commit only.
/// </summary>
table 50196 "CHU Registered Unit"
{
    Caption = 'Registered Unit';
    DataClassification = CustomerContent;
    LookupPageId = "CHU Registered Units List";

    fields
    {
        field(1; "Registration No."; Code[20])
        {
            Caption = 'Registration No.';
            TableRelation = "CHU Student Registration";
        }
        field(2; "Line No."; Integer)
        {
            Caption = 'Line No.';
        }
        field(3; "Unit Code"; Code[10])
        {
            Caption = 'Unit Code';
            TableRelation = "CHU Unit";
        }
        field(4; Stage; Integer)
        {
            Caption = 'Stage';
            MinValue = 1;
        }
        field(5; Mandatory; Boolean)
        {
            Caption = 'Mandatory';
            Description = 'Whether the unit was mandatory on this stage at registration time; audit snapshot, not the allocation''s current value.';
        }
        field(6; Status; Enum "CHU Registration Status")
        {
            Caption = 'Status';
            Editable = false;
        }
        field(20; "Unit Name"; Text[100])
        {
            Caption = 'Unit Name';
            Editable = false;
            FieldClass = FlowField;
            CalcFormula = lookup("CHU Unit".Name where(Code = field("Unit Code")));
        }
    }

    keys
    {
        key(PK; "Registration No.", "Line No.")
        {
            Clustered = true;
        }
        key(UnitKey; "Unit Code")
        {
        }
    }

    trigger OnInsert()
    var
        Registration: Record "CHU Student Registration";
        RegMgt: Codeunit "CHUKA Registration Management";
    begin
        // Route every insertion — UI, API or code — through the same
        // validation so the threshold can never be sidestepped.
        TestField("Registration No.");
        Registration.Get("Registration No.");
        RegMgt.ValidateUnitForRegistration(Registration, "Unit Code", Stage);
        Status := Status::Open;
    end;

    trigger OnDelete()
    var
        Registration: Record "CHU Student Registration";
    begin
        Registration.Get("Registration No.");
        if Registration.Status = Registration.Status::Registered then
            Error('You cannot delete a unit from a completed registration. Cancel the registration first.');
    end;
}
