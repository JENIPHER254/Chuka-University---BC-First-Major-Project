
/// <summary>
/// Module 7. Semester and unit registration. The single most important
/// design rule: the payment threshold is evaluated by
/// ValidateUnitForRegistration() and AGAIN inside CommitRegistration —
/// it is never read from anything captured when a page was opened, so a
/// payment posted since then always widens eligibility and a cancelled
/// credit memo always narrows it, at the moment it matters.
/// </summary>
codeunit 50145 "CHU Registration Management"
{
    Access = Public;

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
        FinanceMgt: Codeunit "CHU Finance Management";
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

        // Payment threshold, evaluated NOW (documented formula in Finance Mgt).
        QualifyingPercent := FinanceMgt.CalcQualifyingPaymentPercent(Registration."Student No.", Registration."Semester Code");
        RequiredPercent := FinanceMgt.EffectiveThresholdPercent(Student."CHU Programme Code");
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
    /// pressing the button — this is the check that matters.
    /// </summary>
    procedure CommitRegistration(RegistrationNo: Code[20])
    var
        Registration: Record "CHU Student Registration";
        RegLines: Record "CHU Registered Unit";
        FinanceMgt: Codeunit "CHU Finance Management";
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
        QualifyingPercent := FinanceMgt.CalcQualifyingPaymentPercent(Registration."Student No.", Registration."Semester Code");
        RequiredPercent := FinanceMgt.EffectiveThresholdPercent(Student."CHU Programme Code");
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

    var
        PayThreshErr: Label 'Student %1: payment threshold for semester %2 not met (%3%% paid, %4%% required).', Comment = '%3 = qualifying percent, %4 = required percent';
        HasRegErr: Label 'Unit %2 is already registered under registration %1.', Comment = 'duplicate registration';
}
