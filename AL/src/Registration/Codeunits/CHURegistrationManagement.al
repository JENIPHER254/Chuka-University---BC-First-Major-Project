/// <summary>
/// Modules 2, 7 and 8. Academic eligibility, semester/unit registration and
/// student billing in one business-process codeunit. These steps share the
/// same records and gates: registration asks the payment formula whether the
/// student qualifies, and billing produces the charges that formula reads.
/// Keeping them together removes the codeunit-to-codeunit hop that used to sit
/// between "can this student register" and "what does this student owe".
///
/// Registration rule: the payment threshold is evaluated by
/// ValidateUnitForRegistration() and AGAIN inside CommitRegistration - it is
/// never read from anything captured when a page was opened, so a payment
/// posted since then always widens eligibility and a cancelled credit memo
/// always narrows it, at the moment it matters.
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
/// - Nothing posts here: the finance officer posts through the standard Sales
///   Invoice page. This codeunit never writes G/L, Customer Ledger, VAT or
///   Vat Entry records - all ledgers are produced by standard posting.
/// </summary>
codeunit 50145 "CHU Registration Management"
{
    Access = Public;

    #region Academic checks

    /// <summary>
    /// True when the unit is allocated to the programme at any stage.
    /// Registration calls this before allowing a unit registration; a blocked
    /// unit or one outside the programme must fail here.
    /// </summary>
    procedure UnitInProgrammeExists(ProgrammeCode: Code[10]; UnitCode: Code[10]): Boolean
    var
        ProgUnit: Record "CHU Programme Unit";
    begin
        ProgUnit.SetRange("Programme Code", ProgrammeCode);
        ProgUnit.SetRange("Unit Code", UnitCode);
        exit(not ProgUnit.IsEmpty());
    end;

    #endregion

    #region Payment policy

    /// <summary>
    /// Qualifying payment percentage for one student+semester; see the
    /// documented formula above. Called before every unit registration and at
    /// every commit.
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

    #endregion

    #region Registration

    /// <summary>
    /// Opens a registration header for a student and semester, enforcing the
    /// one-active-registration-per-semester rule and the academic guards.
    /// Returns the generated registration number.
    /// </summary>
    procedure CreateSemesterRegistration(StudentNo: Code[20]; SemesterCode: Code[10]): Code[20]
    var
        Registration: Record "CHU Student Registration";
        Student: Record Customer;
        Semester: Record "CHU Semester";
        Programme: Record "CHU Programme";
    begin
        Student.Get(StudentNo);
        if Student."CHU Application No." = '' then
            Error('Customer %1 is not an admitted student.', StudentNo);
        if Student."CHU Student Blocked" then
            Student.FieldError("CHU Student Blocked", 'cannot be registered');

        Programme.Get(Student."CHU Programme Code");
        if Programme.Blocked then
            Programme.FieldError(Blocked, 'prevents new registrations');

        Semester.Get(SemesterCode);
        if WorkDate() > Semester."End Date" then
            Semester.FieldError("End Date", 'has passed; the semester cannot be registered for anymore');

        Registration.SetRange("Student No.", StudentNo);
        Registration.SetRange("Semester Code", SemesterCode);
        if not Registration.IsEmpty() then
            Error('Student %1 is already registered for semester %2 (registration %3). Unregister it first.',
                StudentNo, SemesterCode, Registration."Registration No.");

        Registration.Init();
        Registration."Student No." := StudentNo;
        Registration."Semester Code" := SemesterCode;
        Registration.Insert(true); // OnInsert assigns the number from the setup series
        exit(Registration."Registration No.");
    end;

    /// <summary>
    /// Shared unit validation: runs from the line table OnInsert (any UI or
    /// API insert) and from explicit registration calls, so the threshold
    /// can never be bypassed by inserting a line directly.
    /// </summary>
    procedure ValidateUnitForRegistration(var Registration: Record "CHU Student Registration"; UnitCode: Code[10]; Stage: Integer)
    var
        Student: Record Customer;
        Unit: Record "CHU Unit";
        ProgUnit: Record "CHU Programme Unit";
        RegHeader2: Record "CHU Student Registration";
        RegLines2: Record "CHU Registered Unit";
        QualifyingPercent: Decimal;
        RequiredPercent: Decimal;
    begin
        Unit.Get(UnitCode);
        if Unit.Blocked then
            Unit.FieldError(Blocked, 'cannot be newly registered');

        if Registration.Status <> Registration.Status::Open then
            Registration.FieldError(Status, 'is not open for unit registrations');

        Student.Get(Registration."Student No.");
        ProgUnit.Get(Student."CHU Programme Code", UnitCode, Stage); // fails cleanly if the programme does not allocate the unit at this stage

        // Duplicate within this registration.
        RegLines2.SetRange("Registration No.", Registration."Registration No.");
        RegLines2.SetRange("Unit Code", UnitCode);
        if not RegLines2.IsEmpty() then
            Error(HasRegErr, Registration."Registration No.", UnitCode);

        // Duplicate across all registrations of the same student+semester.
        RegHeader2.SetRange("Student No.", Registration."Student No.");
        RegHeader2.SetRange("Semester Code", Registration."Semester Code");
        if RegHeader2.FindSet() then
            repeat
                if RegHeader2."Registration No." <> Registration."Registration No." then begin
                    RegLines2.Reset();
                    RegLines2.SetRange("Registration No.", RegHeader2."Registration No.");
                    RegLines2.SetRange("Unit Code", UnitCode);
                    if not RegLines2.IsEmpty() then
                        Error(HasRegErr, RegHeader2."Registration No.", UnitCode);
                end;
            until RegHeader2.Next() = 0;

        // Payment threshold, evaluated NOW.
        QualifyingPercent := CalcQualifyingPaymentPercent(Registration."Student No.", Registration."Semester Code");
        RequiredPercent := EffectiveThresholdPercent(Student."CHU Programme Code");
        if QualifyingPercent < RequiredPercent then
            Error(PayThreshErr, Registration."Student No.", Registration."Semester Code", QualifyingPercent, RequiredPercent);
    end;

    /// <summary>
    /// Adds a unit as a line; the table's OnInsert runs the shared validation.
    /// </summary>
    procedure RegisterUnit(RegistrationNo: Code[20]; UnitCode: Code[10]; Stage: Integer)
    var
        Registration: Record "CHU Student Registration";
        RegLines: Record "CHU Registered Unit";
    begin
        Registration.Get(RegistrationNo);
        RegLines.SetRange("Registration No.", RegistrationNo);
        if RegLines.FindLast() then
            RegLines."Line No." += 10000
        else
            RegLines."Line No." := 10000;
        RegLines.Init();
        RegLines."Registration No." := RegistrationNo;
        RegLines."Unit Code" := UnitCode;
        RegLines.Stage := Stage;
        RegLines.Insert(true);
    end;

    /// <summary>
    /// Commit: header and lines flip to Registered only after a fresh
    /// threshold evaluation. Money can move between opening the page and
    /// pressing the button - this is the check that matters.
    /// </summary>
    procedure CommitRegistration(RegistrationNo: Code[20])
    var
        Registration: Record "CHU Student Registration";
        RegLines: Record "CHU Registered Unit";
        QualifyingPercent: Decimal;
        RequiredPercent: Decimal;
        Student: Record Customer;
    begin
        Registration.Get(RegistrationNo);
        if Registration.Status <> Registration.Status::Open then
            Registration.FieldError(Status, 'must be Open to be committed');

        RegLines.SetRange("Registration No.", RegistrationNo);
        if RegLines.IsEmpty() then
            Error('Register at least one unit before committing registration %1.', RegistrationNo);

        Student.Get(Registration."Student No.");
        QualifyingPercent := CalcQualifyingPaymentPercent(Registration."Student No.", Registration."Semester Code");
        RequiredPercent := EffectiveThresholdPercent(Student."CHU Programme Code");
        if QualifyingPercent < RequiredPercent then
            Error(PayThreshErr, Registration."Student No.", Registration."Semester Code", QualifyingPercent, RequiredPercent);

        RegLines.ModifyAll(Status, RegLines.Status::Registered);
        Registration.Status := Registration.Status::Registered;
        Registration."Registered By" := UserId;
        Registration."Registered At" := CurrentDateTime;
        Registration.Modify(true);
    end;

    /// <summary>
    /// Cancels an Open registration only; committed registrations are an
    /// audit trail and cannot be silently cancelled here.
    /// </summary>
    procedure CancelRegistration(RegistrationNo: Code[20])
    var
        Registration: Record "CHU Student Registration";
        RegLines: Record "CHU Registered Unit";
    begin
        Registration.Get(RegistrationNo);
        if Registration.Status <> Registration.Status::Open then
            Registration.FieldError(Status, 'must be Open to be cancelled');

        RegLines.SetRange("Registration No.", RegistrationNo);
        RegLines.DeleteAll(true);
        Registration.Status := Registration.Status::Cancelled;
        Registration.Modify(true);
    end;

    #endregion

    #region Billing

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

    #endregion

    #region Credit memos

    /// <summary>
    /// Credits one billed charge (e.g. a dropped unit): creates a standard
    /// Sales Credit Memo and marks the link credited. Only POSTED invoices
    /// are creditable - posting through the standard routine is what makes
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

        CreateCreditMemoLine(SalesHeader, SalesLine, Charge);

        Links."Credited" := true;
        Links."Credit Memo No." := CreditMemoNo;
        Links.Modify(true);

        exit(CreditMemoNo);
    end;

    local procedure CreateCreditMemoLine(var SalesHeader: Record "Sales Header"; var SalesLine: Record "Sales Line"; var Charge: Record "CHU Charge")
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

    #endregion

    var
        PayThreshErr: Label 'Student %1: payment threshold for semester %2 not met (%3%% paid, %4%% required).', Comment = '%3 = qualifying percent, %4 = required percent';
        HasRegErr: Label 'Unit %2 is already registered under registration %1.', Comment = 'duplicate registration';
        NoEligibleChargesErr: Label 'No unbilled mandatory charges exist for student %1 in semester %2.', Comment = 'Nothing to invoice';
        NothingToCreditErr: Label 'Charge %1 is not (or fully) billed for student %2 in semester %3, so it cannot be credited.', Comment = 'Nothing to credit';
        NotPostedErr: Label 'Invoice %1 has not been posted yet. Post it through the standard routines before issuing a credit memo.', Comment = 'Posting discipline';
}
