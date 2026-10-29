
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
        Application.Get(ApplicationNo);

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
