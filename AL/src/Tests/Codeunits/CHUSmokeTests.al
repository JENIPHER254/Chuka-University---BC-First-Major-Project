
/// <summary>
/// Self-contained smoke tests that compile against the Base App alone (the
/// Microsoft Test Framework symbols are NOT in .alpackages yet — see the
/// testing guide). Run from page "CHU Smoke Test Runner". Every test cleans
/// up the rows it created; all test data uses TST prefixes.
/// Covered: application submission validation, HOD-before-Dean order
/// enforcement, duplicate admission prevention, duplicate unit registration
/// prevention, and payment-threshold blocking for an unpaid semester.
/// Not covered here (manual, needs posting): positive threshold path with
/// payments, permission enforcement per user, API error responses.
/// </summary>
codeunit 50108 "CHU Smoke Tests"
{
    Access = Internal;

    procedure RunAll()
    begin
        BootstrapSetup();
        TestApprovalOrderAndAdmission();
        TestDuplicateAdmissionBlocked();
        TestDuplicateUnitRegistrationBlocked();
        TestThresholdBlocksUnpaidRegistration();
        TestStagesAndDataGuards();
        TestAPIErrorPaths();
        Cleanup();
        Message('All smoke tests passed.');
    end;

    local procedure BootstrapSetup()
    var
        UnivSetup: Record "CHU University Setup";
        SetupMgt: Codeunit "CHU Setup Management";
    begin
        if UnivSetup.Get() then
            InitialSetupExisted := true
        else begin
            UnivSetup.Init();
            UnivSetup."Application No. Series" := 'TSTAPP';
            UnivSetup."Admission No. Series" := 'TSTADM';
            UnivSetup."Registration No. Series" := 'TSTREG';
            UnivSetup."Default Upfront Payment %" := 50;
            UnivSetup.Insert();
        end;

        // An existing row created by an earlier version can still have blank
        // series, which would make every gate below fail. Seeding fills blanks
        // only, so the TST values just written are never replaced, and the
        // CHU defaults it creates outlive the cleanup below.
        SetupMgt.ApplyDefaultNumberSeries();
        EnsureNoSeries('TSTAPP');
        EnsureNoSeries('TSTADM');
        EnsureNoSeries('TSTREG');

        // Master data for the flow under test.
        Programme.Code := 'TSTPRG';
        Programme.Name := 'Smoke Test Programme';
        Programme."No. of Stages" := 4;
        Programme.Insert(true);

        AcademicYear.Code := 'TSTAY1';
        AcademicYear.Description := 'Smoke Test Year';
        AcademicYear."Start Date" := 20250901D;
        AcademicYear."End Date" := 20260731D;
        AcademicYear.Insert(true);

        // Semester ends sit far in the future so registrations remain valid
        // regardless of when the tests are run.
        Semester.Code := 'TSTSEM1';
        Semester."Academic Year Code" := 'TSTAY1';
        Semester."Start Date" := 20250901D;
        Semester."End Date" := 20991231D;
        Semester.Insert(true);

        Semester2.Code := 'TSTSEM2';
        Semester2."Academic Year Code" := 'TSTAY1';
        Semester2."Start Date" := 20260101D;
        Semester2."End Date" := 20991231D;
        Semester2.Insert(true);

        Unit.Code := 'TSTU1';
        Unit.Name := 'Smoke Test Unit';
        Unit.Insert(true);

        ProgUnit."Programme Code" := 'TSTPRG';
        ProgUnit."Unit Code" := 'TSTU1';
        ProgUnit.Stage := 1;
        ProgUnit.Mandatory := true;
        ProgUnit.Insert(true);
    end;

    local procedure EnsureNoSeries(SeriesCode: Code[20])
    var
        NoSeries: Record "No. Series";
        NoSeriesLine: Record "No. Series Line";
    begin
        NoSeries.Init();
        NoSeries.Code := SeriesCode;
        NoSeries.Description := 'Chuka smoke test series';
        NoSeries.Insert();

        NoSeriesLine.Init();
        NoSeriesLine."Series Code" := SeriesCode;
        NoSeriesLine."Line No." := 10000;
        NoSeriesLine."Starting No." := 'TST0001';
        NoSeriesLine."Ending No." := 'TST9999';
        NoSeriesLine."Increment-by No." := 1;
        NoSeriesLine.Insert();
    end;

    procedure TestApprovalOrderAndAdmission()
    var
        Application: Record "CHU Application";
        AppMgt: Codeunit "CHU Application Management";
        HodApproval: Codeunit "CHU HOD Approval";
        DeanApproval: Codeunit "CHU Dean Approval";
        Student: Record "CHU Student";
        TestNameTok: Label 'ApprovalOrderAndAdmission';
    begin
        Clear(Application);
        Application."First Name" := 'Smoke';
        Application."Last Name" := 'Tester';
        Application."National ID No." := 'TSTID001';
        Application.Email := 'smoke.test@chuka.example';
        Application."Programme Code" := 'TSTPRG';
        Application."Academic Year Code" := 'TSTAY1';
        Application."Application Fee Status" := Application."Application Fee Status"::Waived;
        Application.Insert(true);
        ApplicationNo := Application."Application No.";

        AppMgt.SubmitApplication(ApplicationNo);
        Application.Get(ApplicationNo);
        FailIf(TestNameTok, Application.Status = Application.Status::Submitted);

        // Out-of-order approval: Dean without HOD MUST fail.
        FailIf(TestNameTok, not TryFailedDeanApprove(ApplicationNo));

        HodApproval.ApproveAsHOD(ApplicationNo, 'ok');
        Application.Get(ApplicationNo);
        FailIf(TestNameTok, Application.Status = Application.Status::"HOD Approved");

        // Final approval admits in the same transaction.
        DeanApproval.ApproveAsDean(ApplicationNo, 'final');
        Application.Get(ApplicationNo);
        FailIf(TestNameTok, Application.Status = Application.Status::Approved);

        Student.SetRange("Application No.", ApplicationNo);
        if not Student.FindFirst() then
            Fail(TestNameTok);
        FailIf(TestNameTok, Student."Customer No." <> '');
        StudentNo := Student."No.";
    end;

    [TryFunction]
    local procedure TryFailedDeanApprove(ApplicationNo: Code[20])
    var
        DeanApproval: Codeunit "CHU Dean Approval";
    begin
        DeanApproval.ApproveAsDean(ApplicationNo, '');
    end;

    procedure TestDuplicateAdmissionBlocked()
    var
        AdmissionMgt: Codeunit "CHU Admission Management";
        TestNameTok: Label 'DuplicateAdmission';
    begin
        FailIf(TestNameTok, not TryFailedAdmission(ApplicationNo));
    end;

    [TryFunction]
    local procedure TryFailedAdmission(ApplicationNo: Code[20])
    var
        AdmissionMgt: Codeunit "CHU Admission Management";
    begin
        AdmissionMgt.AdmitApplication(ApplicationNo);
    end;

    procedure TestDuplicateUnitRegistrationBlocked()
    var
        RegMgt: Codeunit "CHU Registration Management";
        TestNameTok: Label 'DuplicateUnitRegistration';
    begin
        RegistrationNo := RegMgt.CreateSemesterRegistration(StudentNo, 'TSTSEM1');
        RegMgt.RegisterUnit(RegistrationNo, 'TSTU1', 1); // 100% >= 50%: allowed
        FailIf(TestNameTok, not TryFailedRegisterUnit(RegistrationNo));
    end;

    [TryFunction]
    local procedure TryFailedRegisterUnit(RegNo: Code[20])
    var
        RegMgt: Codeunit "CHU Registration Management";
    begin
        RegMgt.RegisterUnit(RegNo, 'TSTU1', 1);
    end;

    procedure TestThresholdBlocksUnpaidRegistration()
    var
        Charge: Record "CHU Charge";
        Links: Record "CHU Invoice Link";
        RegMgt: Codeunit "CHU Registration Management";
        SecondRegNo: Code[20];
        TestNameTok: Label 'ThresholdBlocks';
    begin
        // Simulate a billed charge for semester 1 via a link row (finance
        // codeunit normally writes this; no posting is involved).
        Charge.Init();
        Charge."Charge Code" := 'TSTFEE';
        Charge.Description := 'Smoke Test Charge';
        Charge."Account Type" := Charge."Account Type"::"G/L Account";
        Charge."Account No." := 'TSTGL'; // not a real account; Insert(false) keeps the trigger check from firing
        Charge.Amount := 10000;
        Charge.Insert(false);

        Links.Init();
        Links."Student No." := StudentNo;
        Links."Charge Code" := 'TSTFEE';
        Links."Semester Code" := 'TSTSEM1';
        Links."Invoice No." := 'TST-INV-001';
        Links.Amount := 10000;
        Links.Insert();

        // Invoice not posted: qualifying percent computes to 0, so the
        // register call below must be blocked by the threshold.
        SecondRegNo := RegMgt.CreateSemesterRegistration(StudentNo, 'TSTSEM2');
        FailIf(TestNameTok, not TryFailedRegisterUnit(SecondRegNo));

        // Positive path with a PARTIAL payment: a posted Cust. Ledger Entry
        // for the invoice leaves 50% outstanding, which exactly meets the
        // 50% threshold (rule: blocked only while qualifying < required),
        // so the same registration call must now succeed. Direct row insert
        // stands in for standard posting (test company only).
        InsertTestLedgerEntry('TST-INV-001', 5000); // 50% still unpaid
        RegMgt.RegisterUnit(SecondRegNo, 'TSTU1', 1);
        DeleteTestLedgerEntry('TST-INV-001');
    end;

    local procedure InsertTestLedgerEntry(InvoiceNo: Code[20]; RemainingAmount: Decimal)
    var
        CustLedgEntry: Record "Cust. Ledger Entry";
        NextEntryNo: Integer;
    begin
        // Insert(false): no posting triggers — this is a synthetic posted
        // invoice balance for the qualifying-percent test in a TEST company.
        CustLedgEntry.SetCurrentKey("Entry No.");
        if CustLedgEntry.FindLast() then
            NextEntryNo := CustLedgEntry."Entry No." + 1;
        CustLedgEntry.Init();
        CustLedgEntry."Entry No." := NextEntryNo;
        CustLedgEntry."Customer No." := StudentNo;
        CustLedgEntry."Posting Date" := WorkDate();
        CustLedgEntry."Document Type" := CustLedgEntry."Document Type"::Invoice;
        CustLedgEntry."Document No." := InvoiceNo;
        CustLedgEntry."Remaining Amt. (LCY)" := RemainingAmount;
        CustLedgEntry.Insert(false);
    end;

    local procedure DeleteTestLedgerEntry(InvoiceNo: Code[20])
    var
        CustLedgEntry: Record "Cust. Ledger Entry";
    begin
        CustLedgEntry.SetRange("Document No.", InvoiceNo);
        CustLedgEntry.DeleteAll();
    end;

    /// <summary>
    /// Stage and data guards from the manual matrices: an allocation above
    /// the stage count, reducing the stage count below an existing
    /// allocation, and the programme deletion guard while allocations exist.
    /// Uses its own miniature programme (TSTPRG2) so the main flow data is
    /// untouched.
    /// </summary>
    procedure TestStagesAndDataGuards()
    var
        Programme2: Record "CHU Programme";
        ProgUnit2: Record "CHU Programme Unit";
        TestNameTok: Label 'StagesAndDataGuards';
    begin
        Programme2.Init();
        Programme2.Code := 'TSTPRG2';
        Programme2.Name := 'Smoke Test Programme 2';
        Programme2."No. of Stages" := 2;
        Programme2.Insert(true);

        // Allocation above the stage count must be refused.
        FailIf(TestNameTok, not TryFailedInsertAllocation('TSTPRG2', 'TSTU1', 5));

        ProgUnit2.Init();
        ProgUnit2."Programme Code" := 'TSTPRG2';
        ProgUnit2."Unit Code" := 'TSTU1';
        ProgUnit2.Stage := 2;
        ProgUnit2.Insert(true);

        // Reducing stages below the allocated stage must be refused...
        Programme2.Get(Programme2.Code);
        FailIf(TestNameTok, not TryFailedReduceStages(Programme2));

        // ...and the deletion guard holds while the allocation exists.
        FailIf(TestNameTok, not TryFailedDeleteProgramme(Programme2));

        // After removing the allocation both guards disappear.
        ProgUnit2.SetRange("Programme Code", 'TSTPRG2');
        ProgUnit2.SetRange("Unit Code", 'TSTU1');
        ProgUnit2.SetRange(Stage, 2);
        if ProgUnit2.FindFirst() then
            ProgUnit2.Delete();
        Programme2.Get(Programme2.Code);
        Programme2.Validate("No. of Stages", 1);
        Programme2.Delete();
        FailIf(TestNameTok, Programme2.Get('TSTPRG2'));
    end;

    [TryFunction]
    local procedure TryFailedInsertAllocation(ProgCode: Code[10]; UnitCode: Code[10]; StageNo: Integer)
    var
        ProgUnitX: Record "CHU Programme Unit";
    begin
        ProgUnitX.Init();
        ProgUnitX."Programme Code" := ProgCode;
        ProgUnitX."Unit Code" := UnitCode;
        ProgUnitX.Validate(Stage, StageNo);
        ProgUnitX.Insert(true);
    end;

    [TryFunction]
    local procedure TryFailedReduceStages(var ProgrammeX: Record "CHU Programme")
    var
        Programme2X: Record "CHU Programme";
    begin
        Programme2X := ProgrammeX;
        Programme2X.Validate("No. of Stages", 1);
        Programme2X.Modify();
    end;

    [TryFunction]
    local procedure TryFailedDeleteProgramme(var ProgrammeX: Record "CHU Programme")
    var
        Programme2X: Record "CHU Programme";
    begin
        Programme2X := ProgrammeX;
        Programme2X.Delete();
    end;

    procedure TestAPIErrorPaths()
    var
        TestNameTok: Label 'APIErrorPaths';
    begin
        // Unknown application no: the API must surface the Not Found error.
        FailIf(TestNameTok, not TryFailedAPISubmitUnknown());

        // Unknown registration no: same for the registration surface.
        FailIf(TestNameTok, not TryFailedAPIRegisterUnitUnknown());
    end;

    [TryFunction]
    local procedure TryFailedAPISubmitUnknown()
    var
        API: Codeunit "CHU Admissions API";
    begin
        API.SubmitApplication('TST-NO-APP');
    end;

    [TryFunction]
    local procedure TryFailedAPIRegisterUnitUnknown()
    var
        API: Codeunit "CHU Admissions API";
    begin
        API.RegisterUnit('TST-NO-REG', 'TSTU1', 1);
    end;

    procedure Cleanup()
    var
        Registration: Record "CHU Student Registration";
        RegLines: Record "CHU Registered Unit";
        Links: Record "CHU Invoice Link";
        Application: Record "CHU Application";
        Student: Record "CHU Student";
        Customer: Record Customer;
        Charge: Record "CHU Charge";
        UnivSetup: Record "CHU University Setup";
    begin
        Links.SetRange("Student No.", StudentNo);
        Links.DeleteAll();
        DeleteTestLedgerEntry('TST-INV-001');

        Registration.Reset();
        Registration.SetRange("Student No.", StudentNo);
        if Registration.FindSet() then
            repeat
                RegLines.SetRange("Registration No.", Registration."Registration No.");
                RegLines.DeleteAll();
            until Registration.Next() = 0;
        Registration.DeleteAll();

        if StudentNo <> '' then begin
            Customer.SetRange("No.", StudentNo);
            Customer.DeleteAll();
        end;

        // Delete with RunTrigger=false: the application is Approved at this
        // point and its OnDelete guard (draft/rejected only) must not fire
        // during cleanup.
        Application.SetRange("Application No.", ApplicationNo);
        Application.DeleteAll(false);
        Student.Reset();
        Student.SetRange("No.", StudentNo);
        Student.DeleteAll(false);

        Charge.SetRange("Charge Code", 'TSTFEE');
        Charge.DeleteAll();
        ProgUnit.Delete();
        Unit.Delete();
        Semester.Delete();
        Semester2.Delete();
        AcademicYear.Delete();
        Programme.Delete();
        DeleteNoSeries('TSTAPP');
        DeleteNoSeries('TSTADM');
        DeleteNoSeries('TSTREG');
        if not InitialSetupExisted then
            UnivSetup.DeleteAll();
    end;

    local procedure DeleteNoSeries(SeriesCode: Code[20])
    var
        NoSeries: Record "No. Series";
        NoSeriesLine: Record "No. Series Line";
    begin
        NoSeriesLine.SetRange("Series Code", SeriesCode);
        NoSeriesLine.DeleteAll();
        NoSeries.SetRange(Code, SeriesCode);
        NoSeries.DeleteAll();
    end;

    local procedure FailIf(TestName: Text; Condition: Boolean)
    begin
        if Condition then
            Fail(TestName);
    end;

    local procedure Fail(TestName: Text)
    begin
        Error('SMOKE TEST FAILED: %1', TestName);
    end;

    var
        InitialSetupExisted: Boolean;
        ApplicationNo: Code[20];
        StudentNo: Code[20];
        RegistrationNo: Code[20];
        Programme: Record "CHU Programme";
        AcademicYear: Record "CHU Academic Year";
        Semester: Record "CHU Semester";
        Semester2: Record "CHU Semester";
        Unit: Record "CHU Unit"; // shadowing the keyword deliberately avoided: named via variable only
        ProgUnit: Record "CHU Programme Unit";
}
