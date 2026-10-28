
/// <summary>
/// Module 9. Billing summary per student/semester from the invoice links:
/// what was billed, on which invoice, and whether a credit memo already
/// reverses it. Filter to one student for a statement-style output.
/// </summary>
report 50160 "CHU Student Billing Summary"
{
    UsageCategory = ReportsAndAnalysis;
    ApplicationArea = All;
    Caption = 'Student Billing Summary';
    RDLCLayout = './src/Documents/Layouts/CHUStudentBillingSummary.rdl';

    dataset
    {
        dataitem(Links; "CHU Invoice Link")
        {
            RequestFilterFields = "Student No.", "Semester Code", "Charge Code";

            column(StudentNo; "Student No.") { }
            column(ChargeCode; "Charge Code") { }
            column(SemesterCode; "Semester Code") { }
            column(InvoiceNo; "Invoice No.") { }
            column(Amount; Amount) { }
            column(InvoiceDateText; InvoiceDateText) { }
            column(CreditedText; CreditedText) { }
            column(CreditMemoNo; "Credit Memo No.") { }

            trigger OnAfterGetRecord()
            begin
                InvoiceDateText := Format("Invoice Date");
                CreditedText := Format("Credited");
            end;
        }
    }

    var
        InvoiceDateText: Text[30];
        CreditedText: Text[10];
}
