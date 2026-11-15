
/// <summary>
/// Module 8. Bridge between a billed charge and the standard Sales Invoice
/// that resulted from it. The primary key (student, charge, semester,
/// invoice no.) is what makes duplicate billing detectable, and the
/// qualifying-payment formula sums Amount from these rows together with
/// Remaining amounts from the linked Customer Ledger Entries. Rows are
/// created ONLY by CHUKA Registration Management (billing), never by hand.
/// </summary>
table 50147 "CHU Invoice Link"
{
    Caption = 'Student Invoice Link';
    DataClassification = CustomerContent;
    LookupPageId = "CHU Invoice Link List";

    fields
    {
        field(1; "Student No."; Code[20])
        {
            Caption = 'Student No.';
            TableRelation = Customer;
        }
        field(2; "Charge Code"; Code[10])
        {
            Caption = 'Charge Code';
            TableRelation = "CHU Charge";
        }
        field(3; "Semester Code"; Code[10])
        {
            Caption = 'Semester Code';
            TableRelation = "CHU Semester";
        }
        field(4; "Invoice No."; Code[20])
        {
            Caption = 'Invoice No.';
        }
        field(5; Amount; Decimal)
        {
            Caption = 'Amount';
            DecimalPlaces = 0 : 2;
            MinValue = 0;
        }
        field(6; "Invoice Date"; Date)
        {
            Caption = 'Invoice Date';
        }
        field(7; "Credited"; Boolean)
        {
            Caption = 'Credited';
        }
        field(8; "Credit Memo No."; Code[20])
        {
            Caption = 'Credit Memo No.';
        }
    }

    keys
    {
        key(PK; "Student No.", "Charge Code", "Semester Code", "Invoice No.")
        {
            Clustered = true;
        }
        key(InvoiceKey; "Invoice No.")
        {
        }
    }
}
