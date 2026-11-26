
codeunit 50122 "CHUKA Admissions Management"
{
    Access = Public;

    #region Intake

    procedure CreateFromJson(PayloadJson: Text): Code[20]
    var
        Application: Record "CHU Application";
        Programme: Record "CHU Programme";
        AcademicYear: Record "CHU Academic Year";
        Payload: JsonObject;
        GenderText: Text;
    begin
        if PayloadJson.Trim() = '' then
            Error('The application payload is empty.');

        if not Payload.ReadFrom(PayloadJson) then
            Error('The application payload is not a valid JSON object.');

        Application."First Name" := RequireText(Payload, 'firstName');
        Application."Middle Name" := OptionalText(Payload, 'middleName');
        Application."Last Name" := RequireText(Payload, 'lastName');
        Application."Date of Birth" := OptionalIsoDate(Payload, 'dateOfBirth');

        GenderText := LowerCase(OptionalText(Payload, 'gender'));
        case GenderText of
            '':
                Application.Gender := Application.Gender::"Not Specified";
            'male':
                Application.Gender := Application.Gender::Male;
            'female':
                Application.Gender := Application.Gender::Female;
            'other':
                Application.Gender := Application.Gender::Other;
            'not specified':
                Application.Gender := Application.Gender::"Not Specified";
            else
                Error('gender must be one of Male, Female, Other or Not Specified.');
        end;

        Application."National ID No." := OptionalText(Payload, 'nationalIdNo');
        Application."Passport No." := OptionalText(Payload, 'passportNo');
        Application.Email := OptionalText(Payload, 'email');
        Application."Phone No." := OptionalText(Payload, 'phoneNo');
        Application."Parent/Guardian Name" := OptionalText(Payload, 'parentGuardianName');
        Application."Parent/Guardian Phone" := OptionalText(Payload, 'parentGuardianPhone');

        Application."Programme Code" := RequireText(Payload, 'programmeCode');
        if not Programme.Get(Application."Programme Code") then
            Error('Programme %1 does not exist.', Application."Programme Code");
        if Programme.Blocked then
            Error('Programme %1 is blocked and cannot take new applications.', Programme.Code);

        Application."Academic Year Code" := RequireText(Payload, 'academicYearCode');
        if not AcademicYear.Get(Application."Academic Year Code") then
            Error('Academic year %1 does not exist.', Application."Academic Year Code");

        Application.Insert(true);
        exit(Application."Application No.");
    end;

    local procedure RequireText(Payload: JsonObject; FieldName: Text): Text
    var
        Value: Text;
    begin
        Value := OptionalText(Payload, FieldName);
        if Value = '' then
            Error('Field %1 is required.', FieldName);
        exit(Value);
    end;

    /// <summary>
    /// Reads a string member. Missing members and values that cannot be read as
    /// text (JSON objects and arrays) are treated as empty so a malformed payload
    /// fails on the required-field check with a useful message rather than a
    /// runtime JSON type error. AL has no JsonValue type test, hence the
    /// [TryFunction] conversion below.
    /// </summary>
    local procedure OptionalText(Payload: JsonObject; FieldName: Text): Text
    var
        Token: JsonToken;
        Value: JsonValue;
        TextValue: Text;
    begin
        if not Payload.Get(FieldName, Token) then
            exit('');
        if not Token.IsValue() then
            exit('');

        Value := Token.AsValue();
        if not TryGetText(Value, TextValue) then
            exit('');

        exit(CopyStr(TextValue.Trim(), 1, 100));
    end;

    /// <summary>
    /// Reads a JsonValue as text, reporting a value that cannot be read as text
    /// (an object or an array) as a failure instead of raising a runtime error.
    /// </summary>
    [TryFunction]
    local procedure TryGetText(Value: JsonValue; var TextValue: Text)
    begin
        TextValue := Value.AsText();
    end;

    /// <summary>
    /// Parses an ISO date (YYYY-MM-DD) explicitly instead of using Evaluate,
    /// which depends on the server's regional settings.
    /// </summary>
    local procedure OptionalIsoDate(Payload: JsonObject; FieldName: Text): Date
    var
        Value: Text;
        YearPart: Integer;
        MonthPart: Integer;
        DayPart: Integer;
    begin
        Value := OptionalText(Payload, FieldName);
        if Value = '' then
            exit(0D);

        if StrLen(Value) <> 10 then
            Error('Field %1 must be an ISO date (YYYY-MM-DD).', FieldName);
        if CopyStr(Value, 5, 1) <> '-' then
            Error('Field %1 must be an ISO date (YYYY-MM-DD).', FieldName);
        if CopyStr(Value, 8, 1) <> '-' then
            Error('Field %1 must be an ISO date (YYYY-MM-DD).', FieldName);

        if not Evaluate(YearPart, CopyStr(Value, 1, 4)) then
            Error('Field %1 must be an ISO date (YYYY-MM-DD).', FieldName);
        if not Evaluate(MonthPart, CopyStr(Value, 6, 2)) then
            Error('Field %1 must be an ISO date (YYYY-MM-DD).', FieldName);
        if not Evaluate(DayPart, CopyStr(Value, 9, 2)) then
            Error('Field %1 must be an ISO date (YYYY-MM-DD).', FieldName);

        exit(DMY2Date(DayPart, MonthPart, YearPart));
    end;

    #endregion

    #region Submission and application fee

    /// <summary>
    /// Submission entry point. Gets the record by number, so a caller never
    /// operates on a half-copied Rec. Exposed as the OData action
    /// `SubmitApplication`.
    /// </summary>
    [ServiceEnabled]
    procedure SubmitApplication(ApplicationNo: Code[20])
    var
        Application: Record "CHU Application";
    begin
        Application.Get(ApplicationNo);
        ValidateSubmission(Application);
        Application.Status := Application.Status::Submitted;
        Application.Modify(true);
    end;

    [ServiceEnabled]
    procedure ConfirmApplicationPayment(ApplicationNo: Code[20]; PaymentCode: Code[50]; PaymentDate: Date; PaymentAmount: Decimal)
    var
        Application: Record "CHU Application";
    begin
        ApplicationNo := CopyStr(DelChr(ApplicationNo, '<>', ' '), 1, MaxStrLen(ApplicationNo));
        Application.SetRange("Application No.", ApplicationNo);
        if not Application.FindFirst() then
            Error('Application %1 does not exist in Business Central. Refresh the applications list and try again.', ApplicationNo);

        if Application.Status <> Application.Status::Draft then
            Application.FieldError(Status, 'must be Draft before the application fee is confirmed');
        if Application."Application Fee Status" = Application."Application Fee Status"::Paid then
            Error('The application fee for %1 has already been confirmed.', ApplicationNo);

        if PaymentCode = '' then
            Application.FieldError("Payment Code", 'must be filled in');
        if PaymentDate = 0D then
            Application.FieldError("Payment Date", 'must be filled in');
        if PaymentAmount <= 0 then
            Application.FieldError("Payment Amount", 'must be greater than zero');

        Application."Payment Code" := PaymentCode;
        Application."Payment Date" := PaymentDate;
        Application."Payment Amount" := PaymentAmount;
        Application."Application Fee Status" := Application."Application Fee Status"::Paid;
        Application.Modify(true);
        CreateCashReceiptJournalLine(Application);
    end;

    local procedure CreateCashReceiptJournalLine(Application: Record "CHU Application")
    var
        Setup: Record "CHU University Setup";
        JournalLine: Record "Gen. Journal Line";
        LastJournalLine: Record "Gen. Journal Line";
        SetupMgt: Codeunit "CHUKA Setup Management";
        NextLineNo: Integer;
    begin
        SetupMgt.CheckCashReceiptSetup();
        Setup.Get();

        JournalLine.SetRange("Journal Template Name", Setup."Cash Receipt Journal Template");
        JournalLine.SetRange("Journal Batch Name", Setup."Cash Receipt Journal Batch");
        JournalLine.SetRange("CHU Application No.", Application."Application No.");
        if not JournalLine.IsEmpty() then
            Error('A cash receipt journal line already exists for application %1.', Application."Application No.");

        LastJournalLine.SetRange("Journal Template Name", Setup."Cash Receipt Journal Template");
        LastJournalLine.SetRange("Journal Batch Name", Setup."Cash Receipt Journal Batch");
        if LastJournalLine.FindLast() then
            NextLineNo := LastJournalLine."Line No." + 10000
        else
            NextLineNo := 10000;

        JournalLine.Init();
        JournalLine."Journal Template Name" := Setup."Cash Receipt Journal Template";
        JournalLine."Journal Batch Name" := Setup."Cash Receipt Journal Batch";
        JournalLine."Line No." := NextLineNo;
        JournalLine.Validate("Posting Date", Application."Payment Date");
        JournalLine.Validate("Document Type", JournalLine."Document Type"::Payment);
        JournalLine.Validate("Document No.", Application."Payment Code");
        JournalLine.Validate("Account Type", JournalLine."Account Type"::"Bank Account");
        JournalLine.Validate("Account No.", Setup."Application Fee Bank Account");
        JournalLine.Validate(Description, StrSubstNo('Application fee %1', Application."Application No."));
        JournalLine.Validate(Amount, Application."Payment Amount");
        JournalLine.Validate("Bal. Account Type", JournalLine."Bal. Account Type"::"G/L Account");
        JournalLine.Validate("Bal. Account No.", Setup."Application Fee Account");
        JournalLine."CHU Application No." := Application."Application No.";
        JournalLine."CHU Payment Code" := Application."Payment Code";
        JournalLine."CHU Programme Code" := Application."Programme Code";
        JournalLine.Insert(true);
    end;

    procedure ValidateSubmission(var Application: Record "CHU Application")
    var
        Programme: Record "CHU Programme";
        SetupMgt: Codeunit "CHUKA Setup Management";
    begin
        // Submission validates the application, not admission or billing:
        // only the application series is part of this phase's setup.
        SetupMgt.CheckApplicationSetup();

        Application.TestField("First Name");
        Application.TestField("Last Name");
        // At least one government identifier is mandatory; which one depends
        // on citizenship, not on policy we can guess here.
        if (Application."National ID No." = '') and (Application."Passport No." = '') then
            Application.FieldError("National ID No.", 'or Passport No. must be filled in');
        Application.TestField("Programme Code");
        Application.TestField("Academic Year Code");

        if Application.Status <> Application.Status::Draft then
            Application.FieldError(Status, 'must be Draft to submit');

        Programme.Get(Application."Programme Code");
        if Programme.Blocked then
            Programme.FieldError(Blocked, 'prevents new applications for this programme');

        // Fee discipline: the fee must be paid or explicitly waived.
        if Application."Application Fee Status" = Application."Application Fee Status"::"Not Paid" then
            Application.FieldError("Application Fee Status", 'must be paid or waived before submission');

        // One active (non-rejected) application per identifier per year.
        CheckDuplicate(Application, Application.FieldNo("National ID No."));
        CheckDuplicate(Application, Application.FieldNo("Passport No."));
    end;

    local procedure CheckDuplicate(Application: Record "CHU Application"; IdentifierFieldNo: Integer)
    var
        Application2: Record "CHU Application";
        IdentifierValue: Text;
        IdentifierCaption: Text;
    begin
        case IdentifierFieldNo of
            Application.FieldNo("National ID No."):
                begin
                    IdentifierValue := Application."National ID No.";
                    Application2.SetRange("National ID No.", Application."National ID No.");
                    IdentifierCaption := Application.FieldCaption("National ID No.");
                end;
            Application.FieldNo("Passport No."):
                begin
                    IdentifierValue := Application."Passport No.";
                    Application2.SetRange("Passport No.", Application."Passport No.");
                    IdentifierCaption := Application.FieldCaption("Passport No.");
                end;
            else
                Error(InternalErr);
        end;

        if IdentifierValue = '' then
            exit; // nothing to match on; the mandatory-identifier check already ran

        Application2.SetFilter("Application No.", '<>%1', Application."Application No.");
        Application2.SetRange("Academic Year Code", Application."Academic Year Code");
        Application2.SetFilter(Status, '<>%1', Application2.Status::Rejected);
        if not Application2.IsEmpty() then
            Error('An application with %1 %2 already exists for academic year %3 (application %4).',
                IdentifierCaption, IdentifierValue, Application."Academic Year Code", Application2."Application No.");
    end;

    #endregion

    #region HOD and Dean decisions

    [ServiceEnabled]
    procedure ApproveAsHOD(ApplicationNo: Code[20]; Comments: Text[250])
    var
        Application: Record "CHU Application";
    begin
        Application.Get(ApplicationNo);
        if Application.Status <> Application.Status::Submitted then
            Application.FieldError(Status, 'must be Submitted for HOD approval');

        Application."HOD Approved By" := UserId;
        Application."HOD Approval Date" := WorkDate();
        if Comments <> '' then
            Application."HOD Comments" := Comments;
        Application.Status := Application.Status::"HOD Approved";
        Application.Modify(true);
    end;

    [ServiceEnabled]
    procedure RejectAsHOD(ApplicationNo: Code[20]; Reason: Text[250])
    var
        Application: Record "CHU Application";
    begin
        Application.Get(ApplicationNo);
        if Application.Status <> Application.Status::Submitted then
            Application.FieldError(Status, 'must be Submitted for HOD approval');

        RejectApplication(Application, Reason);
    end;

    [ServiceEnabled]
    procedure ApproveAsDean(ApplicationNo: Code[20]; Comments: Text[250])
    var
        Application: Record "CHU Application";
    begin
        Application.Get(ApplicationNo);
        // Dean may act only on HOD-approved applications.
        if Application.Status <> Application.Status::"HOD Approved" then
            Application.FieldError(Status, 'must be HOD Approved before Dean review');

        Application."Dean Approved By" := UserId;
        Application."Dean Approval Date" := WorkDate();
        if Comments <> '' then
            Application."Dean Comments" := Comments;
        Application.Status := Application.Status::Approved;
        Application.Modify(true);

        // Final approval admits - same transaction, so a failing admission
        // (bad setup, duplicate) rolls the approval back too.
        AdmitApplication(Application."Application No.");
    end;

    [ServiceEnabled]
    procedure RejectAsDean(ApplicationNo: Code[20]; Reason: Text[250])
    var
        Application: Record "CHU Application";
    begin
        Application.Get(ApplicationNo);
        if Application.Status <> Application.Status::"HOD Approved" then
            Application.FieldError(Status, 'must be HOD Approved for Dean rejection');

        RejectApplication(Application, Reason);
    end;

    /// <summary>
    /// Shared rejection recording for both review stages. The stage-specific
    /// status guard runs before this, so the same audit fields are written in
    /// exactly one place.
    /// </summary>
    local procedure RejectApplication(var Application: Record "CHU Application"; Reason: Text[250])
    begin
        Application."Rejected By" := UserId;
        Application."Rejection Date" := WorkDate();
        Application."Rejection Reason" := Reason;
        Application.Status := Application.Status::Rejected;
        Application.Modify(true);
    end;

    #endregion

    #region Admission

    /// <summary>
    /// Admission = converting an Approved application into the standard Customer
    /// record, in ONE transaction. University student fields are stored on the
    /// Customer table extension so Customer is the single student master.
    ///
    /// Duplicate prevention is two-sided: by application number (the same
    /// approval cannot admit twice) and by national ID (a second admission of
    /// the same person via a different application is also refused). No ledger
    /// records are touched here - billing goes through the standard Sales
    /// Header/Line pipeline in Finance Management.
    /// </summary>
    procedure AdmitApplication(ApplicationNo: Code[20])
    var
        Application: Record "CHU Application";
    begin
        Application.Get(ApplicationNo);
        CheckAdmissionEligibility(Application);
        EnsureAdmittedCustomer(Application);
    end;

    procedure CreateApplicantCustomer(ApplicationNo: Code[20]): Code[20]
    var
        Application: Record "CHU Application";
        Customer: Record Customer;
        SetupMgt: Codeunit "CHUKA Setup Management";
    begin
        Application.Get(ApplicationNo);
        if Application.Status <> Application.Status::Draft then
            Application.FieldError(Status, 'must be Draft when the applicant customer is created');

        SetupMgt.CheckAdmissionSetup();
        Customer.SetRange("CHU Application No.", ApplicationNo);
        if Customer.FindFirst() then
            exit(Customer."No.");

        CheckCustomerNationalId(Application);
        CreateStudentAndCustomer(
            Application,
            Customer."CHU Admission Status"::"Not Admitted",
            0D);

        Customer.SetRange("CHU Application No.", ApplicationNo);
        Customer.FindFirst();
        exit(Customer."No.");
    end;

    [ServiceEnabled]
    procedure CustomerNoForApplication(ApplicationNo: Code[20]): Code[20]
    var
        Customer: Record Customer;
    begin
        Customer.SetRange("CHU Application No.", ApplicationNo);
        if not Customer.FindFirst() then
            Error('No customer exists for application %1.', ApplicationNo);
        exit(Customer."No.");
    end;

    local procedure CheckAdmissionEligibility(var Application: Record "CHU Application")
    var
        Customer: Record Customer;
        SetupMgt: Codeunit "CHUKA Setup Management";
    begin
        // Admission creates the student's Customer, so the posting groups it
        // is created with are part of this phase's required setup.
        SetupMgt.CheckAdmissionSetup();

        if Application.Status <> Application.Status::Approved then
            Application.FieldError(Status, 'must be Approved before admission');
        if Application."Application Fee Status" = Application."Application Fee Status"::"Not Paid" then
            Application.FieldError("Application Fee Status", 'must be paid or waived');

        Customer.SetRange("CHU Application No.", Application."Application No.");
        if Customer.FindFirst() then begin
            if Customer."CHU National ID No." <> Application."National ID No." then
                Error('The customer linked to application %1 does not match the applicant National ID.', Application."Application No.");
            exit;
        end;

        CheckCustomerNationalId(Application);
    end;

    local procedure EnsureAdmittedCustomer(var Application: Record "CHU Application")
    var
        Customer: Record Customer;
    begin
        Customer.SetRange("CHU Application No.", Application."Application No.");
        if Customer.FindFirst() then begin
            Customer."CHU Admission Date" := WorkDate();
            Customer."CHU Admission Status" := Customer."CHU Admission Status"::"Pending Admission";
            Customer.Modify(true);
            exit;
        end;

        CreateStudentAndCustomer(
            Application,
            Customer."CHU Admission Status"::"Pending Admission",
            WorkDate());
    end;

    local procedure CheckCustomerNationalId(Application: Record "CHU Application")
    var
        Customer: Record Customer;
    begin
        if Application."National ID No." = '' then
            exit;

        Customer.SetRange("CHU National ID No.", Application."National ID No.");
        if Customer.FindFirst() then
            Error('A student with National ID %1 already exists (%2).', Application."National ID No.", Customer."No.");
    end;

    local procedure CreateStudentAndCustomer(
        var Application: Record "CHU Application";
        AdmissionStatus: Enum "CHU Admission Status";
        AdmissionDate: Date)
    var
        Customer: Record Customer;
        NoSeries: Codeunit "No. Series";
        SetupMgt: Codeunit "CHUKA Setup Management";
        UnivSetup: Record "CHU University Setup";
        FullName: Text[150];
    begin
        FullName := Application."First Name";
        if Application."Middle Name" <> '' then
            FullName := FullName + ' ' + Application."Middle Name";
        FullName := FullName + ' ' + Application."Last Name";
        FullName := CopyStr(FullName, 1, MaxStrLen(Customer.Name));

        UnivSetup := SetupMgt.GetSetup();

        Customer.Init();
        Customer."No." := NoSeries.GetNextNo(SetupMgt.GetNoSeriesCode(true), WorkDate(), true);
        Customer.Name := FullName;
        Customer.Contact := FullName;
        Customer.Validate("Customer Posting Group", UnivSetup."Default Customer Posting Group");
        Customer.Validate("Gen. Bus. Posting Group", UnivSetup."Default Gen. Bus. Posting Grp.");
        Customer.Validate("VAT Bus. Posting Group", UnivSetup."Default VAT Bus. Posting Group");
        Customer."Phone No." := Application."Phone No.";
        Customer."E-Mail" := Application.Email;
        Customer."CHU First Name" := Application."First Name";
        Customer."CHU Middle Name" := Application."Middle Name";
        Customer."CHU Last Name" := Application."Last Name";
        Customer."CHU Date of Birth" := Application."Date of Birth";
        Customer."CHU Gender" := Application.Gender;
        Customer."CHU National ID No." := Application."National ID No.";
        Customer."CHU Programme Code" := Application."Programme Code";
        Customer."CHU Academic Year Code" := Application."Academic Year Code";
        Customer."CHU Application No." := Application."Application No.";
        Customer."CHU Admission Date" := AdmissionDate;
        Customer."CHU Admission Status" := AdmissionStatus;
        Customer."CHU Student Blocked" := false;
        Customer.Insert(true);
    end;

    #endregion

    #region Admission letters

    procedure AdmitStudent(ApplicationNo: Code[20])
    var
        Customer: Record Customer;
    begin
        // The Registrar action issues the letter and then opens the generated
        // document for the single admitted student. VC signature remains a
        // separate operation through SignAdmissionLetter.
        IssueAdmissionLetter(ApplicationNo);

        Customer.SetRange("CHU Application No.", ApplicationNo);
        Customer.FindFirst();
        Report.RunModal(Report::"CHU Admission Letter", false, false, Customer);
    end;

    [ServiceEnabled]
    procedure IssueAdmissionLetter(ApplicationNo: Code[20])
    var
        Application: Record "CHU Application";
        Customer: Record Customer;
    begin
        Application.Get(ApplicationNo);
        if Application.Status <> Application.Status::Approved then
            Application.FieldError(Status, 'must be Approved before the Registrar can admit the student');
        if Application."Admission Letter Issued" then
            Error('The admission letter for application %1 has already been issued.', ApplicationNo);

        Customer.SetRange("CHU Application No.", ApplicationNo);
        if not Customer.FindFirst() then
            Error('No admitted student exists for application %1.', ApplicationNo);

        Application."Admission Letter Issued" := true;
        Application."Admission Letter Issued By" := UserId;
        Application."Admission Letter Issued Date" := WorkDate();
        Application.Modify(true);

        Customer."CHU Admission Status" := Customer."CHU Admission Status"::Admitted;
        Customer.Modify(true);
    end;

    [ServiceEnabled]
    procedure SignAdmissionLetter(ApplicationNo: Code[20])
    var
        Application: Record "CHU Application";
        Customer: Record Customer;
    begin
        Application.Get(ApplicationNo);
        if not Application."Admission Letter Issued" then
            Application.FieldError("Admission Letter Issued", 'must be issued by Admissions before the VC can sign it');
        if Application."Admission Letter Signed" then
            Error('The admission letter for application %1 has already been signed.', ApplicationNo);

        Customer.SetRange("CHU Application No.", ApplicationNo);
        if not Customer.FindFirst() then
            Error('No admitted student exists for application %1.', ApplicationNo);

        Application."Admission Letter Signed" := true;
        Application."Admission Letter Signed By" := UserId;
        Application."Admission Letter Signed Date" := WorkDate();
        Application.Modify(true);

        Customer."CHU Admission Status" := Customer."CHU Admission Status"::"Letter Signed";
        Customer.Modify(true);
    end;

    #endregion

    #region Integration surface

    /// <summary>
    /// Creates a Draft application from JSON. The OData action name is kept
    /// (`CreateApplication`) even though the business procedure is named
    /// CreateFromJson, because the Node layer calls it by action name.
    /// </summary>
    [ServiceEnabled]
    procedure CreateApplication(PayloadJson: Text): Code[20]
    begin
        exit(CreateFromJson(PayloadJson));
    end;

    /// <summary>
    /// Public application: Draft application plus its pending Customer, so the
    /// applicant can track the application before admission. Returns JSON
    /// `{ applicationNo, customerNo }`.
    /// </summary>
    [ServiceEnabled]
    procedure CreatePublicApplication(PayloadJson: Text): Text
    var
        ApplicationNo: Code[20];
        CustomerNo: Code[20];
        Result: JsonObject;
        ResultText: Text;
    begin
        ApplicationNo := CreateFromJson(PayloadJson);
        CustomerNo := CreateApplicantCustomer(ApplicationNo);

        Result.Add('applicationNo', Format(ApplicationNo));
        Result.Add('customerNo', Format(CustomerNo));
        Result.WriteTo(ResultText);
        exit(ResultText);
    end;

    /// <summary>
    /// Admission number for an application, read after Dean approval so the API
    /// does not have to crawl OData. Empty when the applicant is not admitted yet.
    /// </summary>
    [ServiceEnabled]
    procedure StudentNoForApplication(ApplicationNo: Code[20]): Code[20]
    var
        Customer: Record Customer;
    begin
        Customer.SetRange("CHU Application No.", ApplicationNo);
        Customer.FindFirst();
        exit(Customer."No.");
    end;

    [ServiceEnabled]
    procedure CreateSemesterRegistration(StudentNo: Code[20]; SemesterCode: Code[10]): Code[20]
    var
        RegMgt: Codeunit "CHUKA Registration Management";
    begin
        exit(RegMgt.CreateSemesterRegistration(StudentNo, SemesterCode));
    end;

    [ServiceEnabled]
    procedure RegisterUnit(RegistrationNo: Code[20]; UnitCode: Code[10]; Stage: Integer)
    var
        RegMgt: Codeunit "CHUKA Registration Management";
    begin
        RegMgt.RegisterUnit(RegistrationNo, UnitCode, Stage);
    end;

    [ServiceEnabled]
    procedure CommitRegistration(RegistrationNo: Code[20])
    var
        RegMgt: Codeunit "CHUKA Registration Management";
    begin
        RegMgt.CommitRegistration(RegistrationNo);
    end;

    [ServiceEnabled]
    procedure GenerateStudentInvoice(StudentNo: Code[20]; SemesterCode: Code[10]): Code[20]
    var
        RegMgt: Codeunit "CHUKA Registration Management";
    begin
        exit(RegMgt.GenerateStudentInvoice(StudentNo, SemesterCode));
    end;

    [ServiceEnabled]
    procedure CreateCreditMemo(StudentNo: Code[20]; SemesterCode: Code[10]; ChargeCode: Code[10]): Code[20]
    var
        RegMgt: Codeunit "CHUKA Registration Management";
    begin
        exit(RegMgt.CreateCreditMemo(StudentNo, SemesterCode, ChargeCode));
    end;

    #endregion

    #region Portal accounts

    /// <summary>
    /// Creates a portal account from a complete JSON payload and returns its GUID.
    /// No password is accepted here: an account cannot authenticate until a
    /// credential is set through SetPasswordCredential, so it can never be born
    /// with a known default password.
    /// </summary>
    [ServiceEnabled]
    procedure CreatePortalUser(PayloadJson: Text): Text
    var
        PortalUser: Record "CHU Portal User";
        Payload: JsonObject;
        Email: Text;
    begin
        if PayloadJson.Trim() = '' then
            Error('The portal user payload is empty.');
        if not Payload.ReadFrom(PayloadJson) then
            Error('The portal user payload is not a valid JSON object.');

        Email := NormalizeEmail(RequireText(Payload, 'email'));

        PortalUser.SetRange(Email, Email);
        if not PortalUser.IsEmpty() then
            Error('A portal account for %1 already exists.', Email);

        PortalUser.Init();
        PortalUser.Email := Email;
        PortalUser.Name := CopyStr(RequireText(Payload, 'name'), 1, 100);
        PortalUser.Role := ResolveRole(RequireText(Payload, 'role'));
        PortalUser.Department := CopyStr(OptionalText(Payload, 'department'), 1, 100);
        PortalUser.Faculty := CopyStr(OptionalText(Payload, 'faculty'), 1, 100);
        PortalUser."Phone No." := CopyStr(OptionalText(Payload, 'phoneNo'), 1, 30);
        PortalUser."Customer No." := CopyStr(OptionalText(Payload, 'customerNo'), 1, 20);
        PortalUser.Active := OptionalBoolean(Payload, 'active', true);

        // Empty until a credential is set. Stated explicitly so the intent survives
        // a future "default password" shortcut.
        PortalUser."Password Hash" := '';
        PortalUser.Insert(true);

        exit(Format(PortalUser.Id));
    end;

    /// <summary>
    /// Applies a complete profile payload to an existing account, identified by
    /// its current email. Omitted fields are cleared, not left behind. A role or
    /// status change raises the token version, so a demoted or disabled user
    /// cannot keep acting on a token that carries the old authority.
    /// </summary>
    [ServiceEnabled]
    procedure UpdatePortalUser(CurrentEmail: Text; PayloadJson: Text)
    var
        PortalUser: Record "CHU Portal User";
        Payload: JsonObject;
        PreviousRole: Enum "CHU Portal Role";
        WasActive: Boolean;
    begin
        if PayloadJson.Trim() = '' then
            Error('The portal user payload is empty.');
        if not Payload.ReadFrom(PayloadJson) then
            Error('The portal user payload is not a valid JSON object.');
        if not GetPortalUserByEmail(NormalizeEmail(CurrentEmail), PortalUser) then
            Error('No portal account exists for %1.', CurrentEmail);

        PreviousRole := PortalUser.Role;
        WasActive := PortalUser.Active;

        PortalUser.Email := UniquePortalEmail(RequireText(Payload, 'email'), PortalUser.Id);
        PortalUser.Name := CopyStr(RequireText(Payload, 'name'), 1, 100);
        PortalUser.Role := ResolveRole(RequireText(Payload, 'role'));
        PortalUser.Department := CopyStr(OptionalText(Payload, 'department'), 1, 100);
        PortalUser.Faculty := CopyStr(OptionalText(Payload, 'faculty'), 1, 100);
        PortalUser."Phone No." := CopyStr(OptionalText(Payload, 'phoneNo'), 1, 30);
        PortalUser."Customer No." := CopyStr(OptionalText(Payload, 'customerNo'), 1, 20);
        PortalUser.Active := OptionalBoolean(Payload, 'active', PortalUser.Active);

        if (PortalUser.Role <> PreviousRole) or (PortalUser.Active <> WasActive) then
            PortalUser."Token Version" := PortalUser."Token Version" + 1;

        PortalUser.Modify(true);
    end;

    /// <summary>
    /// Stores a new credential. The value must be the Node-generated scrypt
    /// string; anything else is refused so plaintext can never be parked here.
    /// Setting a credential ends every existing session.
    /// </summary>
    [ServiceEnabled]
    procedure SetPasswordCredential(Email: Text; PasswordHash: Text)
    var
        PortalUser: Record "CHU Portal User";
    begin
        if not IsScryptHash(PasswordHash) then
            Error('The password credential is not a scrypt hash and was not stored.');

        if not GetPortalUserByEmail(NormalizeEmail(Email), PortalUser) then
            Error('No portal account exists for %1.', Email);

        PortalUser."Password Hash" := PasswordHash;
        PortalUser."Password Changed At" := CurrentDateTime();
        PortalUser."Token Version" := PortalUser."Token Version" + 1;
        PortalUser.Modify(true);
    end;

    /// <summary>
    /// Ends every token already issued for the account (logout). Returns the new
    /// version, or -1 when there is no such account.
    /// </summary>
    [ServiceEnabled]
    procedure BumpTokenVersion(Email: Text): Integer
    var
        PortalUser: Record "CHU Portal User";
    begin
        if not GetPortalUserByEmail(NormalizeEmail(Email), PortalUser) then
            exit(-1);

        PortalUser."Token Version" := PortalUser."Token Version" + 1;
        PortalUser.Modify(true);
        exit(PortalUser."Token Version");
    end;

    /// <summary>
    /// The stored scrypt hash, or '' when the account does not exist. This is the
    /// only procedure that returns credential material; it exists so the API can
    /// verify a password, and only the integration's permission set grants it.
    /// </summary>
    [ServiceEnabled]
    procedure GetPasswordHash(Email: Text): Text
    var
        PortalUser: Record "CHU Portal User";
    begin
        if not GetPortalUserByEmail(NormalizeEmail(Email), PortalUser) then
            exit('');
        exit(PortalUser."Password Hash");
    end;

    /// <summary>
    /// Records a successful sign-in. Failure here must never block a login that has
    /// already been verified, so the API treats this as best-effort.
    /// </summary>
    [ServiceEnabled]
    procedure TouchLastLogin(Email: Text)
    var
        PortalUser: Record "CHU Portal User";
    begin
        if not GetPortalUserByEmail(NormalizeEmail(Email), PortalUser) then
            exit;
        PortalUser."Last Login At" := CurrentDateTime();
        PortalUser.Modify(true);
    end;

    local procedure GetPortalUserByEmail(Email: Text; var PortalUser: Record "CHU Portal User"): Boolean
    begin
        if Email = '' then
            exit(false);
        PortalUser.Reset();
        PortalUser.SetRange(Email, Email);
        exit(PortalUser.FindFirst());
    end;

    /// <summary>
    /// Normalises and validates the login identifier. Lowercasing here means the
    /// unique key and the API's lookups agree regardless of how BC or a page user
    /// typed it.
    /// </summary>
    local procedure NormalizeEmail(Email: Text): Text
    var
        Value: Text;
    begin
        Value := CopyStr(LowerCase(Email.Trim()), 1, 80);
        if StrPos(Value, '@') < 2 then
            Error('%1 is not a valid email address.', Email);
        exit(Value);
    end;

    /// <summary>Rejects a duplicate email while allowing an account to keep its own.</summary>
    local procedure UniquePortalEmail(Email: Text; CurrentId: Guid): Text
    var
        PortalUser: Record "CHU Portal User";
        Value: Text;
    begin
        Value := NormalizeEmail(Email);
        PortalUser.SetRange(Email, Value);
        if PortalUser.FindSet() then
            if PortalUser.Id <> CurrentId then
                Error('A portal account for %1 already exists.', Value);
        exit(Value);
    end;

    /// <summary>
    /// Maps the API's role code onto the enum. Unknown values are refused rather
    /// than silently defaulted, because a wrong default here is a wrong role.
    /// </summary>
    local procedure ResolveRole(RoleText: Text): Enum "CHU Portal Role"
    var
        Role: Enum "CHU Portal Role";
    begin
        case UpperCase(RoleText.Trim()) of
            'ADMIN':
                exit(Role::ADMIN);
            'ADMISSIONS_OFFICER':
                exit(Role::ADMISSIONS_OFFICER);
            'HOD':
                exit(Role::HOD);
            'DEAN':
                exit(Role::DEAN);
            'REGISTRAR':
                exit(Role::REGISTRAR);
            'FINANCE':
                exit(Role::FINANCE);
            'STUDENT':
                exit(Role::STUDENT);
            'LECTURER':
                exit(Role::LECTURER);
            'VICE_CHANCELLOR':
                exit(Role::VICE_CHANCELLOR);
            else
                Error('%1 is not a portal role.', RoleText);
        end;
    end;

    /// <summary>
    /// Shape check for the scrypt string produced by the API:
    /// `scrypt$N$r$p$saltBase64$keyBase64`. This is not a security check - the KDF
    /// parameters are validated by the verifier - it stops plaintext or a
    /// half-written value from being stored.
    /// </summary>
    local procedure IsScryptHash(PasswordHash: Text): Boolean
    begin
        if StrLen(PasswordHash) < 100 then
            exit(false);
        exit(CopyStr(PasswordHash, 1, 7) = 'scrypt$');
    end;

    local procedure OptionalBoolean(Payload: JsonObject; FieldName: Text; DefaultValue: Boolean): Boolean
    var
        Token: JsonToken;
        Value: JsonValue;
        BoolValue: Boolean;
    begin
        if not Payload.Get(FieldName, Token) then
            exit(DefaultValue);
        if not Token.IsValue() then
            exit(DefaultValue);
        Value := Token.AsValue();
        if not TryGetBoolean(Value, BoolValue) then
            exit(DefaultValue);
        exit(BoolValue);
    end;

    [TryFunction]
    local procedure TryGetBoolean(Value: JsonValue; var BoolValue: Boolean)
    begin
        BoolValue := Value.AsBoolean();
    end;

    #endregion

    #region SOAP read surface

    /// <summary>
    /// JSON list for one portal read entity, served over the SOAP codeunit
    /// service. Field names match API pages 50183-50192 so the portal models are
    /// unchanged after the move from OData to SOAP. Filtering is single-field
    /// equality on the fields the portal filters on; ordering and paging happen
    /// in the client, which is where they happened for the lists that never used
    /// a server-side filter before.
    /// </summary>
    [ServiceEnabled]
    procedure ReadRecords(EntityName: Text; FilterField: Text; FilterValue: Text): Text
    var
        Result: JsonArray;
        ResultText: Text;
    begin
        case LowerCase(EntityName.Trim()) of
            'studentapplications':
                Result := ReadApplications(FilterField, FilterValue);
            'students':
                Result := ReadStudents(FilterField, FilterValue);
            'programmes':
                Result := ReadProgrammes(FilterField, FilterValue);
            'academicyears':
                Result := ReadAcademicYears();
            'semesters':
                Result := ReadSemesters();
            'units':
                Result := ReadUnits(FilterField, FilterValue);
            'semesterregistrations':
                Result := ReadRegistrations(FilterField, FilterValue);
            'unitregistrations':
                Result := ReadUnitRegistrations(FilterField, FilterValue);
            'studentcharges':
                Result := ReadCharges();
            'invoicelinks':
                Result := ReadInvoiceLinks();
            'portalusers':
                Result := ReadPortalUsers(FilterField, FilterValue);
            else
                Error('%1 is not a portal read entity.', EntityName);
        end;

        Result.WriteTo(ResultText);
        exit(ResultText);
    end;

    local procedure ReadApplications(FilterField: Text; FilterValue: Text): JsonArray
    var
        Application: Record "CHU Application";
        Item: JsonObject;
        Result: JsonArray;
    begin
        if FilterField = 'applicationNo' then
            Application.SetRange("Application No.", FilterValue);

        if Application.FindSet() then
            repeat
                Clear(Item);
                Item.Add('applicationNo', Format(Application."Application No."));
                Item.Add('firstName', Application."First Name");
                Item.Add('middleName', Application."Middle Name");
                Item.Add('lastName', Application."Last Name");
                Item.Add('dateOfBirth', IsoDate(Application."Date of Birth"));
                Item.Add('gender', Format(Application.Gender));
                Item.Add('nationalIdNo', Application."National ID No.");
                Item.Add('passportNo', Application."Passport No.");
                Item.Add('email', Application.Email);
                Item.Add('phoneNo', Application."Phone No.");
                Item.Add('parentGuardianName', Application."Parent/Guardian Name");
                Item.Add('parentGuardianPhone', Application."Parent/Guardian Phone");
                Item.Add('programmeCode', Format(Application."Programme Code"));
                Item.Add('academicYearCode', Format(Application."Academic Year Code"));
                Item.Add('applicationDate', IsoDate(Application."Application Date"));
                Item.Add('applicationFeeStatus', Format(Application."Application Fee Status"));
                Item.Add('paymentCode', Format(Application."Payment Code"));
                Item.Add('paymentDate', IsoDate(Application."Payment Date"));
                Item.Add('paymentAmount', Application."Payment Amount");
                Item.Add('status', Format(Application.Status));
                Item.Add('hodApprovedBy', Format(Application."HOD Approved By"));
                Item.Add('hodApprovalDate', IsoDate(Application."HOD Approval Date"));
                Item.Add('hodComments', Application."HOD Comments");
                Item.Add('deanApprovedBy', Format(Application."Dean Approved By"));
                Item.Add('deanApprovalDate', IsoDate(Application."Dean Approval Date"));
                Item.Add('deanComments', Application."Dean Comments");
                Item.Add('rejectionReason', Application."Rejection Reason");
                Item.Add('admissionLetterIssued', Application."Admission Letter Issued");
                Item.Add('admissionLetterIssuedDate', IsoDate(Application."Admission Letter Issued Date"));
                Item.Add('admissionLetterSigned', Application."Admission Letter Signed");
                Item.Add('admissionLetterSignedDate', IsoDate(Application."Admission Letter Signed Date"));
                Result.Add(Item);
            until Application.Next() = 0;

        exit(Result);
    end;

    local procedure ReadStudents(FilterField: Text; FilterValue: Text): JsonArray
    var
        Customer: Record Customer;
        Item: JsonObject;
        Result: JsonArray;
    begin
        // Mirrors API page 50188: only customers that came through admissions
        // and are no longer "Not Admitted" are students.
        Customer.SetFilter("CHU Application No.", '<>%1', '');
        Customer.SetFilter("CHU Admission Status", '<>%1', 'Not Admitted');
        if FilterField = 'no' then
            Customer.SetRange("No.", FilterValue);

        if Customer.FindSet() then
            repeat
                Clear(Item);
                Item.Add('no', Format(Customer."No."));
                Item.Add('firstName', Customer."CHU First Name");
                Item.Add('middleName', Customer."CHU Middle Name");
                Item.Add('lastName', Customer."CHU Last Name");
                Item.Add('gender', Format(Customer."CHU Gender"));
                Item.Add('nationalIdNo', Customer."CHU National ID No.");
                Item.Add('email', Customer."E-Mail");
                Item.Add('phoneNo', Customer."Phone No.");
                Item.Add('programmeCode', Format(Customer."CHU Programme Code"));
                Item.Add('academicYearCode', Format(Customer."CHU Academic Year Code"));
                Item.Add('applicationNo', Format(Customer."CHU Application No."));
                Item.Add('admissionDate', IsoDate(Customer."CHU Admission Date"));
                Item.Add('blocked', Customer."CHU Student Blocked");
                Item.Add('admissionStatus', Format(Customer."CHU Admission Status"));
                Result.Add(Item);
            until Customer.Next() = 0;

        exit(Result);
    end;

    local procedure ReadProgrammes(FilterField: Text; FilterValue: Text): JsonArray
    var
        Programme: Record "CHU Programme";
        Item: JsonObject;
        Result: JsonArray;
    begin
        if FilterField = 'code' then
            Programme.SetRange(Code, FilterValue);

        if Programme.FindSet() then
            repeat
                Clear(Item);
                Item.Add('code', Format(Programme.Code));
                Item.Add('name', Programme.Name);
                Item.Add('qualificationLevel', Format(Programme."Qualification Level"));
                Item.Add('blocked', Programme.Blocked);
                Result.Add(Item);
            until Programme.Next() = 0;

        exit(Result);
    end;

    local procedure ReadAcademicYears(): JsonArray
    var
        AcademicYear: Record "CHU Academic Year";
        Item: JsonObject;
        Result: JsonArray;
    begin
        if AcademicYear.FindSet() then
            repeat
                Clear(Item);
                Item.Add('code', Format(AcademicYear.Code));
                Item.Add('description', AcademicYear.Description);
                Item.Add('startDate', IsoDate(AcademicYear."Start Date"));
                Item.Add('endDate', IsoDate(AcademicYear."End Date"));
                Result.Add(Item);
            until AcademicYear.Next() = 0;

        exit(Result);
    end;

    local procedure ReadSemesters(): JsonArray
    var
        Semester: Record "CHU Semester";
        Item: JsonObject;
        Result: JsonArray;
    begin
        if Semester.FindSet() then
            repeat
                Clear(Item);
                Item.Add('code', Format(Semester.Code));
                Item.Add('description', Semester.Description);
                Item.Add('academicYearCode', Format(Semester."Academic Year Code"));
                Item.Add('startDate', IsoDate(Semester."Start Date"));
                Item.Add('endDate', IsoDate(Semester."End Date"));
                Result.Add(Item);
            until Semester.Next() = 0;

        exit(Result);
    end;

    local procedure ReadUnits(FilterField: Text; FilterValue: Text): JsonArray
    var
        Unit: Record "CHU Unit";
        Item: JsonObject;
        Result: JsonArray;
    begin
        if FilterField = 'code' then
            Unit.SetRange(Code, FilterValue);

        if Unit.FindSet() then
            repeat
                Clear(Item);
                Item.Add('code', Format(Unit.Code));
                Item.Add('name', Unit.Name);
                Item.Add('creditHours', Unit."Credit Hours");
                Item.Add('blocked', Unit.Blocked);
                Result.Add(Item);
            until Unit.Next() = 0;

        exit(Result);
    end;

    local procedure ReadRegistrations(FilterField: Text; FilterValue: Text): JsonArray
    var
        Registration: Record "CHU Student Registration";
        Item: JsonObject;
        Result: JsonArray;
    begin
        if FilterField = 'registrationNo' then
            Registration.SetRange("Registration No.", FilterValue);
        if FilterField = 'studentNo' then
            Registration.SetRange("Student No.", FilterValue);

        if Registration.FindSet() then
            repeat
                Clear(Item);
                Item.Add('registrationNo', Format(Registration."Registration No."));
                Item.Add('studentNo', Format(Registration."Student No."));
                Item.Add('programmeCode', Format(Registration."Programme Code"));
                Item.Add('semesterCode', Format(Registration."Semester Code"));
                Item.Add('registrationDate', IsoDate(Registration."Registration Date"));
                Item.Add('status', Format(Registration.Status));
                Result.Add(Item);
            until Registration.Next() = 0;

        exit(Result);
    end;

    local procedure ReadUnitRegistrations(FilterField: Text; FilterValue: Text): JsonArray
    var
        UnitRegistration: Record "CHU Registered Unit";
        Item: JsonObject;
        Result: JsonArray;
    begin
        if FilterField = 'registrationNo' then
            UnitRegistration.SetRange("Registration No.", FilterValue);

        if UnitRegistration.FindSet() then
            repeat
                Clear(Item);
                Item.Add('registrationNo', Format(UnitRegistration."Registration No."));
                Item.Add('lineNo', UnitRegistration."Line No.");
                Item.Add('unitCode', Format(UnitRegistration."Unit Code"));
                Item.Add('stage', UnitRegistration.Stage);
                Item.Add('mandatory', UnitRegistration.Mandatory);
                Item.Add('status', Format(UnitRegistration.Status));
                Result.Add(Item);
            until UnitRegistration.Next() = 0;

        exit(Result);
    end;

    local procedure ReadCharges(): JsonArray
    var
        Charge: Record "CHU Charge";
        Item: JsonObject;
        Result: JsonArray;
    begin
        if Charge.FindSet() then
            repeat
                Clear(Item);
                Item.Add('chargeCode', Format(Charge."Charge Code"));
                Item.Add('description', Charge.Description);
                Item.Add('amount', Charge.Amount);
                Item.Add('programmeCode', Format(Charge."Programme Code"));
                Item.Add('stage', Charge.Stage);
                Item.Add('semesterCode', Format(Charge."Semester Code"));
                Item.Add('mandatory', Charge.Mandatory);
                Result.Add(Item);
            until Charge.Next() = 0;

        exit(Result);
    end;

    local procedure ReadInvoiceLinks(): JsonArray
    var
        InvoiceLink: Record "CHU Invoice Link";
        Item: JsonObject;
        Result: JsonArray;
    begin
        if InvoiceLink.FindSet() then
            repeat
                Clear(Item);
                Item.Add('studentNo', Format(InvoiceLink."Student No."));
                Item.Add('chargeCode', Format(InvoiceLink."Charge Code"));
                Item.Add('semesterCode', Format(InvoiceLink."Semester Code"));
                Item.Add('invoiceNo', Format(InvoiceLink."Invoice No."));
                Item.Add('amount', InvoiceLink.Amount);
                Item.Add('invoiceDate', IsoDate(InvoiceLink."Invoice Date"));
                Item.Add('credited', InvoiceLink.Credited);
                Result.Add(Item);
            until InvoiceLink.Next() = 0;

        exit(Result);
    end;

    local procedure ReadPortalUsers(FilterField: Text; FilterValue: Text): JsonArray
    var
        PortalUser: Record "CHU Portal User";
        Item: JsonObject;
        Result: JsonArray;
    begin
        if FilterField = 'email' then
            PortalUser.SetRange(Email, LowerCase(FilterValue));

        if PortalUser.FindSet() then
            repeat
                Clear(Item);
                Item.Add('email', PortalUser.Email);
                Item.Add('name', PortalUser.Name);
                Item.Add('role', PortalRoleName(PortalUser.Role));
                Item.Add('department', PortalUser.Department);
                Item.Add('faculty', PortalUser.Faculty);
                Item.Add('phoneNo', PortalUser."Phone No.");
                Item.Add('active', PortalUser.Active);
                Item.Add('customerNo', Format(PortalUser."Customer No."));
                Result.Add(Item);
            until PortalUser.Next() = 0;

        exit(Result);
    end;

    /// <summary>
    /// The enum *name*, not Format()'s caption: the portal stores and checks the
    /// role codes (ADMIN, HOD, ...) and "Administrator" would not match.
    /// </summary>
    local procedure PortalRoleName(Role: Enum "CHU Portal Role"): Text
    begin
        case Role of
            Role::ADMIN:
                exit('ADMIN');
            Role::ADMISSIONS_OFFICER:
                exit('ADMISSIONS_OFFICER');
            Role::HOD:
                exit('HOD');
            Role::DEAN:
                exit('DEAN');
            Role::REGISTRAR:
                exit('REGISTRAR');
            Role::FINANCE:
                exit('FINANCE');
            Role::STUDENT:
                exit('STUDENT');
            Role::LECTURER:
                exit('LECTURER');
            Role::VICE_CHANCELLOR:
                exit('VICE_CHANCELLOR');
        end;
    end;

    /// <summary>ISO date for the JSON contract; empty for the undefined date.</summary>
    local procedure IsoDate(Value: Date): Text
    begin
        if Value = 0D then
            exit('');
        exit(Format(Value, 0, '<Year4>-<Month,2>-<Day,2>'));
    end;

    #endregion

    var
        InternalErr: Label 'Unsupported identifier field in duplicate check.', Comment = 'Internal safeguard, should never surface to users.';
}
