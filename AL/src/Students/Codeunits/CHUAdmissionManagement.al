
/// <summary>
/// Module 5. Admission = converting an Approved application into the standard
/// Customer record, in ONE transaction. University student fields are stored
/// on the Customer table extension so Customer is the single student master.
/// Design decisions:
/// - Duplicate prevention is two-sided: by application number (the same
///   approval cannot admit twice) and by national ID (a second admission of
///   the same person via a different application is also refused).
/// - The Customer gets its "No." = admission number and the posting groups
///   from University Setup. No ledger records are touched here — billing
///   goes through the standard Sales Header/Line pipeline in Module 8.
/// </summary>
codeunit 50168 "CHU Admission Management"
{
    Access = Public;

    procedure AdmitApplication(ApplicationNo: Code[20])
    var
        Application: Record "CHU Application";
    begin
        Application.Get(ApplicationNo);
        CheckAdmissionEligibility(Application);
        CreateStudentAndCustomer(Application);
    end;

    local procedure CheckAdmissionEligibility(var Application: Record "CHU Application")
    var
        Customer: Record Customer;
        SetupMgt: Codeunit "CHU Setup Management";
    begin
        // Admission creates the student's Customer, so the posting groups it
        // is created with are part of this phase's required setup.
        SetupMgt.CheckAdmissionSetup();

        if Application.Status <> Application.Status::Approved then
            Application.FieldError(Status, 'must be Approved before admission');
        if Application."Application Fee Status" = Application."Application Fee Status"::"Not Paid" then
            Application.FieldError("Application Fee Status", 'must be paid or waived');

        // Side 1: the application cannot admit twice.
        Customer.SetRange("CHU Application No.", Application."Application No.");
        if not Customer.IsEmpty() then begin
            Customer.FindFirst();
            Error('Application %1 has already been admitted (customer %2).', Application."Application No.", Customer."No.");
        end;

        // Side 2: the person cannot be admitted twice via two applications.
        // Passport-only applicants are not caught here (no passport field on
        // the student record); National ID dedupe covers the mainstream.
        if Application."National ID No." <> '' then begin
            Customer.Reset();
            Customer.SetRange("CHU National ID No.", Application."National ID No.");
            if not Customer.IsEmpty() then begin
                Customer.FindFirst();
                Error('A student with National ID %1 already exists (%2).', Application."National ID No.", Customer."No.");
            end;
        end;
    end;

    local procedure CreateStudentAndCustomer(var Application: Record "CHU Application")
    var
        Customer: Record Customer;
        NoSeries: Codeunit "No. Series";
        SetupMgt: Codeunit "CHU Setup Management";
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
        Customer."CHU Admission Date" := WorkDate();
        Customer."CHU Admission Status" := Customer."CHU Admission Status"::"Pending Admission";
        Customer."CHU Student Blocked" := false;
        Customer.Insert(true);
    end;
}
