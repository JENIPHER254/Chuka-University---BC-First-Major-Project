
/// <summary>
/// Module 3. The student application. The Primary Key is generated from the
/// setup Application No. Series on insert — no custom numbering logic lives
/// here. Status transitions are NOT editable from pages: the approval
/// codeunits (50154/50155) are the only writers of Status once submitted,
/// so page controls show them read-only. Deletion is possible only while
/// Draft or Rejected. Duplicate matching (National ID / Passport per
/// academic year) is enforced at submission time in codeunit 50153.
/// </summary>
table 50150 "CHU Application"
{
    Caption = 'Student Application';
    DataClassification = CustomerContent;
    LookupPageId = "CHU Application List";
    DrillDownPageId = "CHU Application List";

    fields
    {
        field(1; "Application No."; Code[20])
        {
            Caption = 'Application No.';
            DataClassification = CustomerContent;
        }
        field(10; "First Name"; Text[50])
        {
            Caption = 'First Name';
            DataClassification = EndUserIdentifiableInformation;
        }
        field(11; "Middle Name"; Text[50])
        {
            Caption = 'Middle Name';
            DataClassification = EndUserIdentifiableInformation;
        }
        field(12; "Last Name"; Text[50])
        {
            Caption = 'Last Name';
            DataClassification = EndUserIdentifiableInformation;
        }
        field(13; "Date of Birth"; Date)
        {
            Caption = 'Date of Birth';
            DataClassification = CustomerContent;
        }
        field(14; Gender; Enum "CHU Gender")
        {
            Caption = 'Gender';
        }
        field(15; "National ID No."; Code[20])
        {
            Caption = 'National ID No.';
            DataClassification = EndUserIdentifiableInformation;
        }
        field(16; "Passport No."; Code[20])
        {
            Caption = 'Passport No.';
            DataClassification = EndUserIdentifiableInformation;
        }
        field(17; Email; Text[80])
        {
            Caption = 'Email';
            DataClassification = EndUserIdentifiableInformation;
        }
        field(18; "Phone No."; Text[30])
        {
            Caption = 'Phone No.';
            DataClassification = EndUserIdentifiableInformation;
        }
        field(20; "Parent/Guardian Name"; Text[100])
        {
            Caption = 'Parent/Guardian Name';
            DataClassification = EndUserIdentifiableInformation;
        }
        field(21; "Parent/Guardian Phone"; Text[30])
        {
            Caption = 'Parent/Guardian Phone';
            DataClassification = EndUserIdentifiableInformation;
        }
        field(30; "Programme Code"; Code[10])
        {
            Caption = 'Programme Code';
            TableRelation = "CHU Programme";
        }
        field(31; "Academic Year Code"; Code[10])
        {
            Caption = 'Academic Year Code';
            TableRelation = "CHU Academic Year";
        }
        field(32; "Application Date"; Date)
        {
            Caption = 'Application Date';
        }
        field(33; "Application Fee Status"; Enum "CHU Application Fee Status")
        {
            Caption = 'Application Fee Status';
            InitValue = "Not Paid";
        }
        field(35; "Payment Code"; Code[50])
        {
            Caption = 'Payment Code';
            DataClassification = CustomerContent;
        }
        field(36; "Payment Date"; Date)
        {
            Caption = 'Payment Date';
            DataClassification = CustomerContent;
        }
        field(37; "Payment Amount"; Decimal)
        {
            Caption = 'Payment Amount';
            DataClassification = CustomerContent;
        }
        field(34; Status; Enum "CHU Application Status")
        {
            Caption = 'Status';
            Editable = false;
        }
        field(40; "HOD Approved By"; Code[50])
        {
            Caption = 'HOD Approved By';
            DataClassification = EndUserIdentifiableInformation;
            Editable = false;
        }
        field(41; "HOD Approval Date"; Date)
        {
            Caption = 'HOD Approval Date';
            Editable = false;
        }
        field(42; "HOD Comments"; Text[250])
        {
            Caption = 'HOD Comments';
        }
        field(43; "Dean Approved By"; Code[50])
        {
            Caption = 'Dean Approved By';
            DataClassification = EndUserIdentifiableInformation;
            Editable = false;
        }
        field(44; "Dean Approval Date"; Date)
        {
            Caption = 'Dean Approval Date';
            Editable = false;
        }
        field(45; "Dean Comments"; Text[250])
        {
            Caption = 'Dean Comments';
        }
        field(46; "Rejected By"; Code[50])
        {
            Caption = 'Rejected By';
            DataClassification = EndUserIdentifiableInformation;
            Editable = false;
        }
        field(47; "Rejection Date"; Date)
        {
            Caption = 'Rejection Date';
            Editable = false;
        }
        field(48; "Rejection Reason"; Text[250])
        {
            Caption = 'Rejection Reason';
        }
        field(50; "Admission Letter Issued"; Boolean)
        {
            Caption = 'Admission Letter Issued';
            Editable = false;
        }
        field(51; "Admission Letter Issued By"; Code[50])
        {
            Caption = 'Admission Letter Issued By';
            Editable = false;
        }
        field(52; "Admission Letter Issued Date"; Date)
        {
            Caption = 'Admission Letter Issued Date';
            Editable = false;
        }
        field(53; "Admission Letter Signed"; Boolean)
        {
            Caption = 'Admission Letter Signed';
            Editable = false;
        }
        field(54; "Admission Letter Signed By"; Code[50])
        {
            Caption = 'Admission Letter Signed By';
            Editable = false;
        }
        field(55; "Admission Letter Signed Date"; Date)
        {
            Caption = 'Admission Letter Signed Date';
            Editable = false;
        }
    }

    keys
    {
        key(PK; "Application No.")
        {
            Clustered = true;
        }
        // Duplicate-application lookups at submission time.
        key(DupKey; "National ID No.", "Academic Year Code")
        {
        }
        key(PassportKey; "Passport No.", "Academic Year Code")
        {
        }
        key(StatusKey; Status)
        {
        }
    }

    trigger OnInsert()
    var
        NoSeries: Codeunit "No. Series";
        SetupMgt: Codeunit "CHUKA Setup Management";
    begin
        if "Application No." = '' then begin
            // Fail fast when setup is missing. Only the application series is
            // required to number a Draft: posting groups are admission's
            // business and must not block public intake.
            SetupMgt.CheckApplicationSetup();
            "Application No." := NoSeries.GetNextNo(SetupMgt.GetNoSeriesCode(false), WorkDate(), true);
        end;
        if "Application Date" = 0D then
            "Application Date" := WorkDate();
    end;

    trigger OnDelete()
    begin
        // Only a draft or a rejected application may be removed; approvals
        // are an immutable audit trail once they start.
        if not (Status in [Status::Draft, Status::Rejected]) then
            Error('You cannot delete application %1 with status %2. Reject it first if needed.', "Application No.", Status);
    end;
}
