
/// <summary>
/// Module 4. Head of Department review stage. Deliberately its own object,
/// not a procedure inside a shared workflow codeunit: AL permissions are
/// granted per object, so giving HODs Execute rights here can never grant
/// the Dean's decision. Ordering is enforced inside every procedure
/// regardless of who calls it — approving out of order fails on status,
/// not on permissions alone.
/// </summary>
codeunit 50154 "CHU HOD Approval"
{
    Access = Public;

    procedure ApproveAsHOD(ApplicationNo: Code[20])
    begin
        ApproveAsHOD(ApplicationNo, '');
    end;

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

    procedure RejectAsHOD(ApplicationNo: Code[20]; Reason: Text[250])
    var
        Application: Record "CHU Application";
    begin
        Application.Get(ApplicationNo);
        if Application.Status <> Application.Status::Submitted then
            Application.FieldError(Status, 'must be Submitted for HOD approval');

        Application."Rejected By" := UserId;
        Application."Rejection Date" := WorkDate();
        Application."Rejection Reason" := Reason;
        Application.Status := Application.Status::Rejected;
        Application.Modify(true);
    end;
}
