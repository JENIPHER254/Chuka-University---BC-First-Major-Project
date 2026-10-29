
/// <summary>
/// Module 8. Billing, credit memos and the qualifying-payment formula.
///
/// QUALIFYING PAYMENT FORMULA (documented rule):
///   Due        = SUM( CHU Invoice Link.Amount )            for the student+semester
///   Unpaid     = SUM( Cust. Ledger Entry."Remaining Amt. (LCY)" )
///                over the linked invoices (zero for unposted invoices)
///   Qualifying% = Round( (Due - Unpaid) / Due * 100, 0.01 ), clamped to 0..100
/// Notes:
/// - The denominator uses the LINKED charge amounts, so an unposted invoice
///   already counts as due (registration stays blocked until it is posted
///   and paid).
/// - Remaining Amount naturally accounts for applied payments AND applied
///   credit memos; nothing extra is needed for partial payments.
/// - Nothing posts here: the finance officer posts through the standard
///   Sales Invoice page. This codeunit never writes G/L, Customer Ledger,
///   VAT or Vat Entry records — all ledgers are produced by standard posting.
/// </summary>
codeunit 50148 "CHU Finance Management"
{
    Access = Public;

    /// <summary>
    /// Qualifying payment percentage for one student+semester; see the
    /// documented formula above. Called by Registration Management before
    /// every unit registration and at every commit.
    /// </summary>
    procedure CalcQualifyingPaymentPercent(StudentNo: Code[20]; SemesterCode: Code[10]): Decimal
    var
        Student: Record Customer;
        Links: Record "CHU Invoice Link";
        CustLedgEntry: Record "Cust. Ledger Entry";
        TotalDue: Decimal;
        Unpaid: Decimal;
    begin
        Student.Get(StudentNo);

        Links.SetRange("Student No.", StudentNo);
        Links.SetRange("Semester Code", SemesterCode);
        if not Links.FindSet() then
            exit(100); // nothing billed for this semester yet: not a threshold failure

        repeat
            TotalDue += Links.Amount;
            CustLedgEntry.Reset();
            CustLedgEntry.SetRange("Customer No.", Student."No.");
            CustLedgEntry.SetRange("Document Type", CustLedgEntry."Document Type"::Invoice);
            CustLedgEntry.SetRange("Document No.", Links."Invoice No.");
            if CustLedgEntry.FindFirst() then
                Unpaid += CustLedgEntry."Remaining Amt. (LCY)"; // 0 while unposted, falls as payments/credit memos apply
        until Links.Next() = 0;

        if TotalDue <= 0 then
            exit(100);

        exit(CalcPercent(TotalDue, Unpaid));
    end;

    local procedure CalcPercent(TotalDue: Decimal; Unpaid: Decimal): Decimal
    var
        Percent: Decimal;
    begin
        Percent := Round((TotalDue - Unpaid) / TotalDue * 100, 0.01);
        if Percent > 100 then
            Percent := 100;
        if Percent < 0 then
            Percent := 0;
        exit(Percent);
    end;

    /// <summary>
    /// Programme-level upfront override; 0 (unset) inherits the setup default,
    /// so a programme can only raise the requirement by entering its own
    /// positive value.
    /// </summary>
    procedure EffectiveThresholdPercent(ProgrammeCode: Code[10]): Decimal
    var
        Programme: Record "CHU Programme";
        SetupMgt: Codeunit "CHU Setup Management";
    begin
        Programme.Get(ProgrammeCode);
        if Programme."Upfront Payment %" > 0 then
            exit(Programme."Upfront Payment %");
        exit(SetupMgt.GetSetup()."Default Upfront Payment %");
    end;

    /// <summary>
    /// Generates one standard Sales Invoice containing the student's eligible
    /// charges for the given semester. Duplicate billing is impossible: a
    /// charge already linked to a (non-credited) invoice for the same
    /// student+semester is skipped, and the exception tells the caller why.
    /// </summary>
    procedure GenerateStudentInvoice(StudentNo: Code[20]; SemesterCode: Code[10]): Code[20]
    var
        Student: Record Customer;
        Semester: Record "CHU Semester";
        Charge: Record "CHU Charge";
        Links: Record "CHU Invoice Link";
        SalesSetup: Record "Sales & Receivables Setup";
        SalesHeader: Record "Sales Header";
        SalesLine: Record "Sales Line";
        NoSeries: Codeunit "No. Series";
        SetupMgt: Codeunit "CHU Setup Management";
        LineNo: Integer;
        InvoiceNo: Code[20];
    begin
        // Billing a student needs the admitted Customer (and therefore the
        // posting groups), not the application or registration series.
        SetupMgt.CheckAdmissionSetup();
        Student.Get(StudentNo);
        if Student."CHU Application No." = '' then
            Error('Customer %1 is not an admitted student.', StudentNo);
        if Student."CHU Student Blocked" then
            Student.FieldError("CHU Student Blocked", 'cannot be invoiced');
        Semester.Get(SemesterCode);

        CheckEligibleChargesExist(Student, SemesterCode); // fail BEFORE creating an empty invoice

        SalesSetup.Get();
        SalesSetup.TestField("Invoice Nos.");

        SalesHeader.Init();
        SalesHeader."Document Type" := SalesHeader."Document Type"::Invoice;
        SalesHeader."No." := NoSeries.GetNextNo(SalesSetup."Invoice Nos.", WorkDate(), true);
        SalesHeader.Insert(true);
        SalesHeader.Validate("Sell-to Customer No.", Student."No.");
        SalesHeader."Posting Date" := WorkDate();
        SalesHeader.Modify(true);
        InvoiceNo := SalesHeader."No.";

        Charge.Reset();
        Charge.SetFilter("Programme Code", '%1|%2', '', Student."CHU Programme Code");
        Charge.SetRange(Stage, 0); // stage-scoped charges are billed by their own flow, not batch billing
        Charge.SetFilter("Semester Code", '%1|%2', '', SemesterCode);
        Charge.SetRange(Mandatory, true);
        if Charge.FindSet() then
            repeat
                if not ChargeAlreadyLinked(Charge."Charge Code", StudentNo, SemesterCode) then begin
                    LineNo += 10000;
                    CreateInvoiceLine(SalesHeader, SalesLine, Charge, LineNo);
                    InsertInvoiceLink(StudentNo, Charge, SemesterCode, InvoiceNo);
                end;
            until Charge.Next() = 0;

        exit(InvoiceNo);
    end;

    local procedure CheckEligibleChargesExist(var Student: Record Customer; SemesterCode: Code[10])
    var
        Charge: Record "CHU Charge";
        Links: Record "CHU Invoice Link";
        Found: Boolean;
    begin
        Charge.Reset();
        Charge.SetFilter("Programme Code", '%1|%2', '', Student."CHU Programme Code");
        Charge.SetRange(Stage, 0);
        Charge.SetFilter("Semester Code", '%1|%2', '', SemesterCode);
        Charge.SetRange(Mandatory, true);
        if Charge.FindSet() then
            repeat
                if (Charge.Amount > 0) and not ChargeAlreadyLinked(Charge."Charge Code", Student."No.", SemesterCode) then
                    Found := true;
            until Charge.Next() = 0;
        if not Found then
            Error(NoEligibleChargesErr, Student."No.", SemesterCode);
    end;

    local procedure ChargeAlreadyLinked(ChargeCode: Code[10]; StudentNo: Code[20]; SemesterCode: Code[10]): Boolean
    var
        Links: Record "CHU Invoice Link";
    begin
        Links.SetRange("Student No.", StudentNo);
        Links.SetRange("Semester Code", SemesterCode);
        Links.SetRange("Charge Code", ChargeCode);
        Links.SetRange("Credited", false);
        exit(not Links.IsEmpty());
    end;

    local procedure CreateInvoiceLine(var SalesHeader: Record "Sales Header"; var SalesLine: Record "Sales Line"; var Charge: Record "CHU Charge"; LineNo: Integer)
    begin
        SalesLine.Init();
        SalesLine."Document Type" := SalesHeader."Document Type";
        SalesLine."Document No." := SalesHeader."No.";
        SalesLine."Line No." := LineNo;
        case Charge."Account Type" of
            Charge."Account Type"::"G/L Account":
                SalesLine.Validate(Type, SalesLine.Type::"G/L Account");
            Charge."Account Type"::Item:
                SalesLine.Validate(Type, SalesLine.Type::Item);
        end;
        SalesLine.Validate("No.", Charge."Account No.");
        SalesLine.Description := Charge.Description;
        SalesLine.Validate(Quantity, 1);
        SalesLine.Validate("Unit Price", Charge.Amount);
        if Charge."VAT Prod. Posting Group" <> '' then
            SalesLine.Validate("VAT Prod. Posting Group", Charge."VAT Prod. Posting Group");
        SalesLine.Insert(true);
    end;

    local procedure InsertInvoiceLink(StudentNo: Code[20]; var Charge: Record "CHU Charge"; SemesterCode: Code[10]; InvoiceNo: Code[20])
    var
        Links: Record "CHU Invoice Link";
    begin
        Links.Init();
        Links."Student No." := StudentNo;
        Links."Charge Code" := Charge."Charge Code";
        Links."Semester Code" := SemesterCode;
        Links."Invoice No." := InvoiceNo;
        Links.Amount := Charge.Amount;
        Links."Invoice Date" := WorkDate();
        Links.Insert(true);
    end;

    /// <summary>
    /// Credits one billed charge (e.g. a dropped unit): creates a standard
    /// Sales Credit Memo and marks the link credited. Only POSTED invoices
    /// are creditable — posting through the standard routine is what makes
    /// the ledger amounts the formula relies on.
    /// </summary>
    procedure CreateCreditMemo(StudentNo: Code[20]; SemesterCode: Code[10]; ChargeCode: Code[10]): Code[20]
    var
        Student: Record Customer;
        Charge: Record "CHU Charge";
        Links: Record "CHU Invoice Link";
        SalesSetup: Record "Sales & Receivables Setup";
        SalesHeader: Record "Sales Header";
        SalesLine: Record "Sales Line";
        PostedInvoice: Record "Sales Invoice Header";
        NoSeries: Codeunit "No. Series";
        CreditMemoNo: Code[20];
    begin
        Student.Get(StudentNo);
        if Student."CHU Application No." = '' then
            Error('Customer %1 is not an admitted student.', StudentNo);
        Charge.Get(ChargeCode);

        Links.SetRange("Student No.", StudentNo);
        Links.SetRange("Semester Code", SemesterCode);
        Links.SetRange("Charge Code", ChargeCode);
        Links.SetRange("Credited", false);
        if not Links.FindFirst() then
            Error(NothingToCreditErr, ChargeCode, StudentNo, SemesterCode);

        if not PostedInvoice.Get(Links."Invoice No.") then
            Error(NotPostedErr, Links."Invoice No.");

        SalesSetup.Get();
        SalesSetup.TestField("Credit Memo Nos.");

        SalesHeader.Init();
        SalesHeader."Document Type" := SalesHeader."Document Type"::"Credit Memo";
        SalesHeader."No." := NoSeries.GetNextNo(SalesSetup."Credit Memo Nos.", WorkDate(), true);
        SalesHeader.Insert(true);
        SalesHeader.Validate("Sell-to Customer No.", Student."No.");
        SalesHeader."Posting Date" := WorkDate();
        SalesHeader.Modify(true);
        CreditMemoNo := SalesHeader."No.";

        CreateSalesLine(SalesHeader, SalesLine, Charge);

        Links."Credited" := true;
        Links."Credit Memo No." := CreditMemoNo;
        Links.Modify(true);

        exit(CreditMemoNo);
    end;

    local procedure CreateSalesLine(var SalesHeader: Record "Sales Header"; var SalesLine: Record "Sales Line"; var Charge: Record "CHU Charge")
    begin
        SalesLine.Init();
        SalesLine."Document Type" := SalesHeader."Document Type";
        SalesLine."Document No." := SalesHeader."No.";
        SalesLine."Line No." := 10000;
        case Charge."Account Type" of
            Charge."Account Type"::"G/L Account":
                SalesLine.Validate(Type, SalesLine.Type::"G/L Account");
            Charge."Account Type"::Item:
                SalesLine.Validate(Type, SalesLine.Type::Item);
        end;
        SalesLine.Validate("No.", Charge."Account No.");
        SalesLine.Description := Charge.Description + ' (Credit)';
        SalesLine.Validate(Quantity, 1);
        SalesLine.Validate("Unit Price", Charge.Amount);
        if Charge."VAT Prod. Posting Group" <> '' then
            SalesLine.Validate("VAT Prod. Posting Group", Charge."VAT Prod. Posting Group");
        SalesLine.Insert(true);
    end;

    var
        NoEligibleChargesErr: Label 'No unbilled mandatory charges exist for student %1 in semester %2.', Comment = 'Nothing to invoice';
        NothingToCreditErr: Label 'Charge %1 is not (or fully) billed for student %2 in semester %3, so it cannot be credited.', Comment = 'Nothing to credit';
        NotPostedErr: Label 'Invoice %1 has not been posted yet. Post it through the standard routines before issuing a credit memo.', Comment = 'Posting discipline';
}
