
/// <summary>
/// Module 5. Admission = converting an Approved application into a Student
/// record plus a standard Customer, in ONE transaction. Design decisions:
/// - Duplicate prevention is two-sided: by application number (the same
///   approval cannot admit twice) and by national ID (a second admission of
///   the same person via a different application is also refused).
/// - The Customer gets its "No." = admission number (supported: Customer
///   OnInsert keeps an explicitly assigned number) and the posting groups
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
        Student: Record "CHU Student";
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
        Student.SetRange("Application No.", Application."Application No.");
        if not Student.IsEmpty() then
            Error('Application %1 has already been admitted (student %2).', Application."Application No.", Student."No.");

        // Side 2: the person cannot be admitted twice via two applications.
        // Passport-only applicants are not caught here (no passport field on
        // the student record); National ID dedupe covers the mainstream.
        if Application."National ID No." <> '' then begin
            Student.Reset();
            Student.SetRange("National ID No.", Application."National ID No.");
            if not Student.IsEmpty() then
                Error('A student with National ID %1 already exists (%2).', Application."National ID No.", Student."No.");
        end;
    end;

    local procedure CreateStudentAndCustomer(var Application: Record "CHU Application")
    var
        Student: Record "CHU Student";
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

        Student.Init();
        Student."No." := NoSeries.GetNextNo(SetupMgt.GetNoSeriesCode(true), WorkDate(), true);
        Student."First Name" := Application."First Name";
        Student."Middle Name" := Application."Middle Name";
        Student."Last Name" := Application."Last Name";
        Student."Date of Birth" := Application."Date of Birth";
        Student.Gender := Application.Gender;
        Student."National ID No." := Application."National ID No.";
        Student.Email := Application.Email;
        Student."Phone No." := Application."Phone No.";
        Student."Programme Code" := Application."Programme Code";
        Student."Academic Year Code" := Application."Academic Year Code";
        Student."Application No." := Application."Application No.";
        Student."Admission Date" := WorkDate();
        Student.Insert(true);

        Customer.Init();
        Customer."No." := Student."No."; // admission number doubles as the Customer No.
        Customer.Name := FullName;
        Customer.Contact := FullName;
        Customer.Validate("Customer Posting Group", UnivSetup."Default Customer Posting Group");
        Customer.Validate("Gen. Bus. Posting Group", UnivSetup."Default Gen. Bus. Posting Grp.");
        Customer.Validate("VAT Bus. Posting Group", UnivSetup."Default VAT Bus. Posting Group");
        Customer."Phone No." := Application."Phone No.";
        Customer."E-Mail" := Application.Email;
        Customer.Insert(true);

        Student."Customer No." := Customer."No.";
        Student.Modify(true);
    end;
}
