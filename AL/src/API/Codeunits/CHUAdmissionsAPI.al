
/// <summary>
/// Module 11. The ONLY surface for business operations from the future
/// Node.js backend. Every procedure delegates to the dedicated codeunit, so
/// the API layer adds no logic of its own and the validation happens in
/// exactly one place. Published as a web service (Code Unit), the
/// [ServiceEnabled] procedures become OData actions callable by POST from
/// the Node backend. Direct writes to sensitive tables stay unavailable
/// through the API pages.
/// </summary>
codeunit 50193 "CHU Admissions API"
{
    Access = Public;

    [ServiceEnabled]
    procedure CreateApplication(PayloadJson: Text): Code[20]
    var
        Intake: Codeunit "CHU Application Intake";
    begin
        // Creates a Draft only. Status and application-fee status are never taken
        // from the caller: that would bypass the sequential approval workflow and
        // the fee gate that submission enforces.
        exit(Intake.CreateFromJson(PayloadJson));
    end;

    [ServiceEnabled]
    procedure CreatePublicApplication(PayloadJson: Text): Text
    var
        Intake: Codeunit "CHU Application Intake";
        AdmissionMgt: Codeunit "CHU Admission Management";
        ApplicationNo: Code[20];
        CustomerNo: Code[20];
        Result: JsonObject;
        ResultText: Text;
    begin
        ApplicationNo := Intake.CreateFromJson(PayloadJson);
        CustomerNo := AdmissionMgt.CreateApplicantCustomer(ApplicationNo);

        Result.Add('applicationNo', Format(ApplicationNo));
        Result.Add('customerNo', Format(CustomerNo));
        Result.WriteTo(ResultText);
        exit(ResultText);
    end;

    [ServiceEnabled]
    procedure SubmitApplication(ApplicationNo: Code[20])
    var
        AppMgt: Codeunit "CHU Application Management";
    begin
        AppMgt.SubmitApplication(ApplicationNo);
    end;

    [ServiceEnabled]
    procedure ConfirmApplicationPayment(ApplicationNo: Code[20]; PaymentCode: Code[50]; PaymentDate: Date; PaymentAmount: Decimal)
    var
        AppMgt: Codeunit "CHU Application Management";
    begin
        AppMgt.ConfirmApplicationPayment(ApplicationNo, PaymentCode, PaymentDate, PaymentAmount);
    end;

    [ServiceEnabled]
    procedure IssueAdmissionLetter(ApplicationNo: Code[20])
    var
        AppMgt: Codeunit "CHU Application Management";
    begin
        AppMgt.IssueAdmissionLetter(ApplicationNo);
    end;

    [ServiceEnabled]
    procedure SignAdmissionLetter(ApplicationNo: Code[20])
    var
        AppMgt: Codeunit "CHU Application Management";
    begin
        AppMgt.SignAdmissionLetter(ApplicationNo);
    end;

    [ServiceEnabled]
    procedure ApproveAsHOD(ApplicationNo: Code[20]; Comments: Text[250])
    var
        HodApproval: Codeunit "CHU HOD Approval";
    begin
        HodApproval.ApproveAsHOD(ApplicationNo, Comments);
    end;

    [ServiceEnabled]
    procedure RejectAsHOD(ApplicationNo: Code[20]; Reason: Text[250])
    var
        HodApproval: Codeunit "CHU HOD Approval";
    begin
        HodApproval.RejectAsHOD(ApplicationNo, Reason);
    end;

    [ServiceEnabled]
    procedure ApproveAsDean(ApplicationNo: Code[20]; Comments: Text[250])
    var
        DeanApproval: Codeunit "CHU Dean Approval";
    begin
        DeanApproval.ApproveAsDean(ApplicationNo, Comments);
    end;

    [ServiceEnabled]
    procedure RejectAsDean(ApplicationNo: Code[20]; Reason: Text[250])
    var
        DeanApproval: Codeunit "CHU Dean Approval";
    begin
        DeanApproval.RejectAsDean(ApplicationNo, Reason);
    end;

    [ServiceEnabled]
    procedure StudentNoForApplication(ApplicationNo: Code[20]): Code[20]
    var
        Customer: Record Customer;
    begin
        // Read-style operation for the Node layer after Dean approval: the
        // admission number without crawling OData.
        Customer.SetRange("CHU Application No.", ApplicationNo);
        Customer.FindFirst();
        exit(Customer."No.");
    end;

    [ServiceEnabled]
    procedure CustomerNoForApplication(ApplicationNo: Code[20]): Code[20]
    var
        AdmissionMgt: Codeunit "CHU Admission Management";
    begin
        exit(AdmissionMgt.CustomerNoForApplication(ApplicationNo));
    end;

    [ServiceEnabled]
    procedure CreateSemesterRegistration(StudentNo: Code[20]; SemesterCode: Code[10]): Code[20]
    var
        RegMgt: Codeunit "CHU Registration Management";
    begin
        exit(RegMgt.CreateSemesterRegistration(StudentNo, SemesterCode));
    end;

    [ServiceEnabled]
    procedure RegisterUnit(RegistrationNo: Code[20]; UnitCode: Code[10]; Stage: Integer)
    var
        RegMgt: Codeunit "CHU Registration Management";
    begin
        RegMgt.RegisterUnit(RegistrationNo, UnitCode, Stage);
    end;

    [ServiceEnabled]
    procedure CommitRegistration(RegistrationNo: Code[20])
    var
        RegMgt: Codeunit "CHU Registration Management";
    begin
        RegMgt.CommitRegistration(RegistrationNo);
    end;

    [ServiceEnabled]
    procedure GenerateStudentInvoice(StudentNo: Code[20]; SemesterCode: Code[10]): Code[20]
    var
        FinanceMgt: Codeunit "CHU Finance Management";
    begin
        exit(FinanceMgt.GenerateStudentInvoice(StudentNo, SemesterCode));
    end;

    [ServiceEnabled]
    procedure CreateCreditMemo(StudentNo: Code[20]; SemesterCode: Code[10]; ChargeCode: Code[10]): Code[20]
    var
        FinanceMgt: Codeunit "CHU Finance Management";
    begin
        exit(FinanceMgt.CreateCreditMemo(StudentNo, SemesterCode, ChargeCode));
    end;
}
