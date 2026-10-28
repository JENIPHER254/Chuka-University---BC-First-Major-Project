
/// <summary>
/// Module 6. Student charge master. A charge bills one account:
/// "G/L Account" accounts post straight on the invoice line; Item charges
/// require inventory/pricing setup (the billing codeunit invoices both, the
/// difference is only the line Type). Programme/Stage/Semester scoping uses
/// the "blank means any" convention instead of three reason codes: it keeps
/// one flexible master table without duplicating rows for every programme.
/// VAT is NOT hard-coded per charge type: the VAT Prod. Posting Group here
/// feeds the standard VAT Posting Setup on the invoice line, so VAT treatment
/// stays a posting-setup decision made by finance, not by this code.
/// </summary>
table 50180 "CHU Charge"
{
    Caption = 'Student Charge';
    DataClassification = CustomerContent;
    LookupPageId = "CHU Charge List";
    DrillDownPageId = "CHU Charge List";

    fields
    {
        field(1; "Charge Code"; Code[10])
        {
            Caption = 'Charge Code';
            DataClassification = CustomerContent;
            NotBlank = true;
        }
        field(2; Description; Text[100])
        {
            Caption = 'Description';
            DataClassification = CustomerContent;
        }
        field(3; "Account Type"; Enum "CHU Charge Account Type")
        {
            Caption = 'Account Type';
        }
        field(4; "Account No."; Code[20])
        {
            Caption = 'Account No.';
            TableRelation = if ("Account Type" = const("G/L Account")) "G/L Account" else
                if ("Account Type" = const(Item)) Item;
        }
        field(5; Amount; Decimal)
        {
            Caption = 'Amount';
            DecimalPlaces = 0 : 2;
            MinValue = 0;
        }
        field(6; "Programme Code"; Code[10])
        {
            Caption = 'Programme Code';
            TableRelation = "CHU Programme";
            Description = 'Blank = applies to every programme.';
        }
        field(7; Stage; Integer)
        {
            Caption = 'Stage';
            MinValue = 0;
            Description = '0 = applies to every stage; anything else applies to that stage only.';
        }
        field(8; "Semester Code"; Code[10])
        {
            Caption = 'Semester Code';
            TableRelation = "CHU Semester";
            Description = 'Blank = applies every semester.';
        }
        field(9; Mandatory; Boolean)
        {
            Caption = 'Mandatory';
            InitValue = true;
        }
        field(10; "VAT Prod. Posting Group"; Code[10])
        {
            Caption = 'VAT Prod. Posting Group';
            TableRelation = "VAT Product Posting Group";
        }
    }

    keys
    {
        key(PK; "Charge Code")
        {
            Clustered = true;
        }
    }

    var
        AcctNoErr: Label '%1 must be filled in for a %2 charge.', Comment = 'Account No., account type';

    local procedure CheckAccountMatchesType()
    begin
        // A blank account cannot be billed later; fail here where the
        // correction is easiest.
        if "Account No." = '' then
            Error(AcctNoErr, FieldCaption("Account No."), "Account Type");
    end;

    trigger OnInsert()
    begin
        CheckAccountMatchesType();
    end;

    trigger OnModify()
    begin
        CheckAccountMatchesType();
    end;
}
