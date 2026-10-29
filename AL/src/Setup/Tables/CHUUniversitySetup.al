
/// <summary>
/// Module 1. Singleton configuration record for university-specific settings.
/// Depends only on long-stable standard tables (No. Series, posting groups,
/// G/L Account). Every field here is consumed by later modules: number series
/// by application/admission creation, posting groups by Customer creation,
/// the payment % by registration eligibility, signatory details by reports.
/// The gates in codeunit 50112 (CheckApplicationSetup / CheckAdmissionSetup /
/// CheckRegistrationSetup) are what later modules call before dependent
/// operations, each asking only for the fields its own phase consumes.
/// </summary>
table 50110 "CHU University Setup"
{
    Caption = 'University Setup';
    DataClassification = CustomerContent;

    fields
    {
        // Constant singleton key; lazy-inserted on first Get (see codeunit 50112).
        field(1; "Primary Key"; Code[10])
        {
            Caption = 'Primary Key';
            DataClassification = SystemMetadata;
        }

        // ---- Number series (standard BC No. Series machinery, nothing custom) ----
        field(10; "Application No. Series"; Code[20])
        {
            Caption = 'Application No. Series';
            TableRelation = "No. Series";
        }
        field(11; "Admission No. Series"; Code[20])
        {
            Caption = 'Admission No. Series';
            TableRelation = "No. Series";
        }

        // ---- Customer creation defaults (assigned to the Customer at admission) ----
        field(20; "Default Customer Posting Group"; Code[20])
        {
            Caption = 'Default Customer Posting Group';
            TableRelation = "Customer Posting Group";
        }
        field(21; "Default Gen. Bus. Posting Grp."; Code[20])
        {
            Caption = 'Default Gen. Business Posting Group';
            TableRelation = "Gen. Business Posting Group";
        }
        field(22; "Default VAT Bus. Posting Group"; Code[20])
        {
            Caption = 'Default VAT Bus. Posting Group';
            TableRelation = "VAT Business Posting Group";
        }

        // ---- Payment and fee configuration ----
        field(30; "Default Upfront Payment %"; Integer)
        {
            Caption = 'Default Upfront Payment %';
            MinValue = 0;
            MaxValue = 100;
            InitValue = 50;
        }
        field(31; "Application Fee"; Decimal)
        {
            Caption = 'Application Fee';
            MinValue = 0;
        }
        // Optional fee account so the application fee can be invoiced via
        // standard routines; verified against G/L Account table at compile.
        field(32; "Application Fee Account"; Code[20])
        {
            Caption = 'Application Fee Account';
            TableRelation = "G/L Account";
        }
        field(33; "Registration No. Series"; Code[20])
        {
            Caption = 'Registration No. Series';
            TableRelation = "No. Series";
        }

        field(34; "Cash Receipt Journal Template"; Code[10])
        {
            Caption = 'Cash Receipt Journal Template';
            TableRelation = "Gen. Journal Template".Name where(Type = const("Cash Receipts"));
        }
        field(35; "Cash Receipt Journal Batch"; Code[10])
        {
            Caption = 'Cash Receipt Journal Batch';
            TableRelation = "Gen. Journal Batch".Name where("Journal Template Name" = field("Cash Receipt Journal Template"));
        }
        field(36; "Application Fee Bank Account"; Code[20])
        {
            Caption = 'Application Fee Bank Account';
            TableRelation = "Bank Account";
        }

        // ---- Signatory block used by Module 9 report layouts ----
        field(40; "VC Signatory Name"; Text[100])
        {
            Caption = 'Vice-Chancellor Signatory Name';
            DataClassification = EndUserIdentifiableInformation; // personal name -> classified accordingly
        }
        field(41; "VC Signatory Title"; Text[100])
        {
            Caption = 'Vice-Chancellor Signatory Title';
        }
    }

    keys
    {
        key(PK; "Primary Key")
        {
            Clustered = true;
        }
    }

    trigger OnInsert()
    begin
        // Guarantee the singleton key on first insert from any code path.
        TestField("Primary Key");
    end;
}
