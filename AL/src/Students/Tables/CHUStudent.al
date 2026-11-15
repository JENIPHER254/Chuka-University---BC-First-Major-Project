
/// <summary>
/// Module 5. The admitted student. One row per admission; the "No." is the
/// admission number from the setup series and doubles as the Customer No.
/// (supported pattern: the Customer "No." is assigned explicitly, bypassing
/// the Customer series since ownership of the number belongs to the
/// university admission flow). Student-specific academic data lives HERE
/// rather than in a Customer tableextension — the Customer needs only
/// posting groups (assigned at creation), and keeping academic fields off
/// the Customer keeps the standard table clean for finance use. Deleting a
/// student is blocked through the UI? No page offers it; the table stays
/// protected by Billing/registration references (Modules 7/8).
/// </summary>
table 50165 "CHU Student"
{
    Caption = 'Student';
    ObsoleteState = Pending;
    ObsoleteReason = 'Students are now stored as standard Customers with the CHU Customer Extension fields.';
    ObsoleteTag = '1.0.1.3';
    DataClassification = CustomerContent;
    LookupPageId = "CHU Student List";
    DrillDownPageId = "CHU Student List";

    fields
    {
        field(1; "No."; Code[20])
        {
            Caption = 'No.';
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
        field(16; Email; Text[80])
        {
            Caption = 'Email';
            DataClassification = EndUserIdentifiableInformation;
        }
        field(17; "Phone No."; Text[30])
        {
            Caption = 'Phone No.';
            DataClassification = EndUserIdentifiableInformation;
        }
        field(20; "Programme Code"; Code[10])
        {
            Caption = 'Programme Code';
            TableRelation = "CHU Programme";
        }
        field(21; "Academic Year Code"; Code[10])
        {
            Caption = 'Academic Year Code';
            TableRelation = "CHU Academic Year";
        }
        field(22; "Customer No."; Code[20])
        {
            Caption = 'Customer No.';
            TableRelation = Customer;
        }
        field(30; "Application No."; Code[20])
        {
            Caption = 'Application No.';
            TableRelation = "CHU Application";
        }
        field(31; "Admission Date"; Date)
        {
            Caption = 'Admission Date';
        }
        field(32; Blocked; Boolean)
        {
            Caption = 'Blocked';
        }
    }

    keys
    {
        key(PK; "No.")
        {
            Clustered = true;
        }
        key(ApplicationKey; "Application No.")
        {
        }
        key(CustomerKey; "Customer No.")
        {
        }
        key(IdentityKey; "National ID No.")
        {
        }
    }

    trigger OnInsert()
    var
        NoSeries: Codeunit "No. Series";
        SetupMgt: Codeunit "CHUKA Setup Management";
    begin
        // UI-created students (rare; the normal path is the Dean approval
        // transaction) still get a proper admission number.
        if "No." = '' then begin
            SetupMgt.CheckAdmissionSetup();
            "No." := NoSeries.GetNextNo(SetupMgt.GetNoSeriesCode(true), WorkDate(), true);
        end;
        if "Admission Date" = 0D then
            "Admission Date" := WorkDate();
    end;
}
