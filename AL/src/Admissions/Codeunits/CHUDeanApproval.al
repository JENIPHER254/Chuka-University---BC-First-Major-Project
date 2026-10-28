
/// <summary>
/// Module 4. Dean review stage — final approval. The order rule lives here
/// as a status check, not in the UI: any caller (card action, API, future
/// job queue) that reaches this procedure while the application is still
/// unapproved by the HOD fails immediately. On approval, admission runs in
/// the same transaction — semantics: one commit produces an Approved
/// application AND its student/admission record, or neither.
/// </summary>
codeunit 50155 "CHU Dean Approval"
{
    Access = Public;

    procedure ApproveAsDean(ApplicationNo: Code[20])
    begin
        ApproveAsDean(ApplicationNo, '');
    end;

    procedure ApproveAsDean(ApplicationNo: Code[20]; Comments: Text[250])
    var
        Application: Record "CHU Application";
        AdmissionMgt: Codeunit "CHU Admission Management";
    begin
        Application.Get(ApplicationNo);
        // Module 4 rule: Dean may act only on HOD-approved applications.
        if Application.Status <> Application.Status::"HOD Approved" then
            Application.FieldError(Status, 'must be HOD Approved before Dean review');

        Application."Dean Approved By" := UserId;
        Application."Dean Approval Date" := WorkDate();
        if Comments <> '' then
            Application."Dean Comments" := Comments;
        Application.Status := Application.Status::Approved;
        Application.Modify(true);

        // Module 5: final approval admits — same transaction, so a failing
        // admission (bad setup, duplicate) rolls the approval back too.
        AdmissionMgt.AdmitApplication(Application."Application No.");
    end;

    procedure RejectAsDean(ApplicationNo: Code[20]; Reason: Text[250])
    var
        Application: Record "CHU Application";
    begin
        Application.Get(ApplicationNo);
        if Application.Status <> Application.Status::"HOD Approved" then
            Application.FieldError(Status, 'must be HOD Approved for Dean rejection');

        Application."Rejected By" := UserId;
        Application."Rejection Date" := WorkDate();
        Application."Rejection Reason" := Reason;
        Application.Status := Application.Status::Rejected;
        Application.Modify(true);
    end;
}
