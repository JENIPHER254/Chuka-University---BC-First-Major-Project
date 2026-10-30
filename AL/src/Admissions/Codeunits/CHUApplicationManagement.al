
/// <summary>
/// Module 3/4. Application submission. Keeping the validations in one
/// procedure (ValidateSubmission) means the same checks run no matter who
/// calls submission — the card action, an API wrapper or a test. The
/// duplicate check looks at National ID / Passport per academic year and
/// ignores rejected applications, so a reapplication is legal.
/// </summary>
codeunit 50153 "CHU Application Management"
{
    Access = Public;

    procedure SubmitApplication(ApplicationNo: Code[20])
    begin
        SubmitApplication(ApplicationNo, '');
    end;

    /// <summary>
    /// Full submission entry point. Gets the record by number, so a caller
    /// never operates on a half-copied Rec.
    /// </summary>
    procedure SubmitApplication(ApplicationNo: Code[20]; Comment: Text[250])
    var
        Application: Record "CHU Application";
    begin
        Application.Get(ApplicationNo);
        ValidateSubmission(Application);
        Application.Status := Application.Status::Submitted;
        if Comment <> '' then
            Application."HOD Comments" := Comment;
        Application.Modify(true);
    end;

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

    local procedure CreateCashReceiptJournalLine(Application: Record "CHU Application")
    var
        Setup: Record "CHU University Setup";
        JournalLine: Record "Gen. Journal Line";
        LastJournalLine: Record "Gen. Journal Line";
        SetupMgt: Codeunit "CHU Setup Management";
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
        Application2: Record "CHU Application";
        Programme: Record "CHU Programme";
        SetupMgt: Codeunit "CHU Setup Management";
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

    var
        InternalErr: Label 'Unsupported identifier field in duplicate check.', Comment = 'Internal safeguard, should never surface to users.';
}
