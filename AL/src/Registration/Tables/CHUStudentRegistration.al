
/// <summary>
/// Module 7. Semester registration header. One active registration per
/// student per semester (StudentSemester key + creation-time check in the
/// registration codeunit). The header moves Open -> Registered through
/// Registration Management (50145) which re-runs the payment-threshold and
/// eligibility checks at commit time — never trusting a value captured when
/// the page was opened. FlowFields pull the student context that billing and
/// reports need without duplicating it.
/// </summary>
table 50195 "CHU Student Registration"
{
    Caption = 'Student Registration';
    DataClassification = CustomerContent;
    LookupPageId = "CHU Student Registration List";
    DrillDownPageId = "CHU Student Registration List";

    fields
    {
        field(1; "Registration No."; Code[20])
        {
            Caption = 'Registration No.';
            DataClassification = CustomerContent;
        }
        field(10; "Student No."; Code[20])
        {
            Caption = 'Student No.';
            TableRelation = "CHU Student";
        }
        field(11; "Semester Code"; Code[10])
        {
            Caption = 'Semester Code';
            TableRelation = "CHU Semester";
        }
        field(12; "Registration Date"; Date)
        {
            Caption = 'Registration Date';
        }
        field(13; Status; Enum "CHU Registration Status")
        {
            Caption = 'Status';
            Editable = false;
        }
        field(14; "Registered By"; Code[50])
        {
            Caption = 'Registered By';
            DataClassification = EndUserIdentifiableInformation;
            Editable = false;
        }
        field(15; "Registered At"; DateTime)
        {
            Caption = 'Registered At';
            Editable = false;
        }
        field(20; "Student Name"; Text[150])
        {
            Caption = 'Student Name';
            Editable = false;
            FieldClass = FlowField;
            CalcFormula = lookup("CHU Student"."First Name" where("No." = field("Student No.")));
            Description = 'First lookup; last name fetched by reports via a second lookup for order stability.';
        }
        field(21; "Programme Code"; Code[10])
        {
            Caption = 'Programme Code';
            Editable = false;
            FieldClass = FlowField;
            CalcFormula = lookup("CHU Student"."Programme Code" where("No." = field("Student No.")));
        }
        field(22; "Customer No."; Code[20])
        {
            Caption = 'Customer No.';
            Editable = false;
            FieldClass = FlowField;
            CalcFormula = lookup("CHU Student"."Customer No." where("No." = field("Student No.")));
        }
    }

    keys
    {
        key(PK; "Registration No.")
        {
            Clustered = true;
        }
        key(StudentSemester; "Student No.", "Semester Code")
        {
        }
        key(StatusKey; Status)
        {
        }
    }

    trigger OnInsert()
    var
        NoSeries: Codeunit "No. Series";
        SetupMgt: Codeunit "CHU Setup Management";
    begin
        if "Registration No." = '' then begin
            SetupMgt.CheckRequiredSetupFields();
            "Registration No." := NoSeries.GetNextNo(SetupMgt.GetRegistrationNoSeries(), WorkDate(), true);
        end;
        if "Registration Date" = 0D then
            "Registration Date" := WorkDate();
    end;
}
