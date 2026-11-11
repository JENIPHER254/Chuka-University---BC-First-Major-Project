
/// <summary>
/// Module 8. Finance review list for the charge-to-invoice links. Read-only
/// by design: links are written only by the billing procedures of CHU
/// Registration Management so the
/// duplicate-prevention data stays trustworthy.
/// </summary>
page 50149 "CHU Invoice Link List"
{
    Caption = 'Student Invoice Links';
    PageType = List;
    SourceTable = "CHU Invoice Link";
    Editable = false;
    UsageCategory = Lists;
    ApplicationArea = All;

    layout
    {
        area(Content)
        {
            repeater(Links)
            {
                field("Student No."; Rec."Student No.")
                {
                    ApplicationArea = All;
                    ToolTip = 'Student whose charge was billed.';
                }
                field("Charge Code"; Rec."Charge Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Billed charge.';
                }
                field("Semester Code"; Rec."Semester Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Billing period (semester).';
                }
                field("Invoice No."; Rec."Invoice No.")
                {
                    ApplicationArea = All;
                    ToolTip = 'Standard sales invoice covering this charge.';
                }
                field(Amount; Rec.Amount)
                {
                    ApplicationArea = All;
                    ToolTip = 'Amount of the charge on the invoice.';
                }
                field("Invoice Date"; Rec."Invoice Date")
                {
                    ApplicationArea = All;
                    ToolTip = 'Date the invoice was generated.';
                }
                field("Credited"; Rec."Credited")
                {
                    ApplicationArea = All;
                    ToolTip = 'Whether a credit memo already reverses this charge.';
                }
                field("Credit Memo No."; Rec."Credit Memo No.")
                {
                    ApplicationArea = All;
                    ToolTip = 'Credit memo number, if credited.';
                }
            }
        }
    }
}
