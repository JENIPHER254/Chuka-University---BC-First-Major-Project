
/// <summary>
/// Module 3. Application card. All workflow-audit fields are Editable=false:
/// transitions belong to the approval codeunits, never to manual edits, so
/// even a user with MODIFY access cannot fake an approval trail from the UI.
/// </summary>
page 50151 "CHU Application"
{
    Caption = 'Student Application';
    PageType = Card;
    SourceTable = "CHU Application";
    UsageCategory = None;
    ApplicationArea = All;

    layout
    {
        area(Content)
        {
            group(General)
            {
                Caption = 'General';

                field("Application No."; Rec."Application No.")
                {
                    ApplicationArea = All;
                    ToolTip = 'Number generated from the university setup series.';
                }
                field("Application Date"; Rec."Application Date")
                {
                    ApplicationArea = All;
                    ToolTip = 'Date the application was entered.';
                }
                field(Status; Rec.Status)
                {
                    ApplicationArea = All;
                    Editable = false;
                    ToolTip = 'Workflow status; changes only through approved actions.';
                }
            }
            group("Applicant Details")
            {
                Caption = 'Applicant Details';

                field("First Name"; Rec."First Name")
                {
                    ApplicationArea = All;
                    ToolTip = 'Applicant first name.';
                }
                field("Middle Name"; Rec."Middle Name")
                {
                    ApplicationArea = All;
                    ToolTip = 'Applicant middle name.';
                }
                field("Last Name"; Rec."Last Name")
                {
                    ApplicationArea = All;
                    ToolTip = 'Applicant last name.';
                }
                field("Date of Birth"; Rec."Date of Birth")
                {
                    ApplicationArea = All;
                    ToolTip = 'Applicant date of birth.';
                }
                field(Gender; Rec.Gender)
                {
                    ApplicationArea = All;
                    ToolTip = 'Applicant gender.';
                }
                field("National ID No."; Rec."National ID No.")
                {
                    ApplicationArea = All;
                    ToolTip = 'National identity number.';
                }
                field("Passport No."; Rec."Passport No.")
                {
                    ApplicationArea = All;
                    ToolTip = 'Passport number, for non-citizen applicants.';
                }
                field(Email; Rec.Email)
                {
                    ApplicationArea = All;
                    ToolTip = 'Contact email.';
                }
                field("Phone No."; Rec."Phone No.")
                {
                    ApplicationArea = All;
                    ToolTip = 'Contact phone number.';
                }
            }
            group("Parent/Guardian")
            {
                Caption = 'Parent/Guardian';

                field("Parent/Guardian Name"; Rec."Parent/Guardian Name")
                {
                    ApplicationArea = All;
                    ToolTip = 'Full name of the parent or guardian.';
                }
                field("Parent/Guardian Phone"; Rec."Parent/Guardian Phone")
                {
                    ApplicationArea = All;
                    ToolTip = 'Contact phone of the parent or guardian.';
                }
            }
            group("Academic Details")
            {
                Caption = 'Academic Details';

                field("Programme Code"; Rec."Programme Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Programme applied for.';
                }
                field("Academic Year Code"; Rec."Academic Year Code")
                {
                    ApplicationArea = All;
                    ToolTip = 'Academic year of admission sought.';
                }
                field("Application Fee Status"; Rec."Application Fee Status")
                {
                    ApplicationArea = All;
                    ToolTip = 'Fee must be paid or waived before the application can be submitted.';
                }
            }
            group(Approvals)
            {
                Caption = 'Approvals';
                ShowCaption = false;

                field("HOD Approved By"; Rec."HOD Approved By")
                {
                    ApplicationArea = All;
                    Editable = false;
                    ToolTip = 'User who performed the HOD decision.';
                }
                field("HOD Approval Date"; Rec."HOD Approval Date")
                {
                    ApplicationArea = All;
                    Editable = false;
                    ToolTip = 'When the HOD decision was recorded.';
                }
                field("HOD Comments"; Rec."HOD Comments")
                {
                    ApplicationArea = All;
                    Editable = false;
                    ToolTip = 'HOD decision comments.';
                }
                field("Dean Approved By"; Rec."Dean Approved By")
                {
                    ApplicationArea = All;
                    Editable = false;
                    ToolTip = 'User who performed the Dean decision.';
                }
                field("Dean Approval Date"; Rec."Dean Approval Date")
                {
                    ApplicationArea = All;
                    Editable = false;
                    ToolTip = 'When the Dean decision was recorded.';
                }
                field("Dean Comments"; Rec."Dean Comments")
                {
                    ApplicationArea = All;
                    Editable = false;
                    ToolTip = 'Dean decision comments.';
                }
                field("Rejected By"; Rec."Rejected By")
                {
                    ApplicationArea = All;
                    Editable = false;
                    ToolTip = 'User who rejected the application.';
                }
                field("Rejection Date"; Rec."Rejection Date")
                {
                    ApplicationArea = All;
                    Editable = false;
                    ToolTip = 'When the rejection was recorded.';
                }
                field("Rejection Reason"; Rec."Rejection Reason")
                {
                    ApplicationArea = All;
                    Editable = false;
                    ToolTip = 'Reason for rejection, if rejected.';
                }
            }
            group(Admission)
            {
                Caption = 'Admission Letter';

                field("Admission Letter Issued"; Rec."Admission Letter Issued")
                {
                    ApplicationArea = All;
                    Editable = false;
                    ToolTip = 'Whether the Registrar has generated the admission letter.';
                }
                field("Admission Letter Issued Date"; Rec."Admission Letter Issued Date")
                {
                    ApplicationArea = All;
                    Editable = false;
                    ToolTip = 'Date the Registrar generated the admission letter.';
                }
                field("Admission Letter Signed"; Rec."Admission Letter Signed")
                {
                    ApplicationArea = All;
                    Editable = false;
                    ToolTip = 'Whether the Vice-Chancellor has signed the admission letter.';
                }
                field("Admission Letter Signed Date"; Rec."Admission Letter Signed Date")
                {
                    ApplicationArea = All;
                    Editable = false;
                    ToolTip = 'Date the Vice-Chancellor signed the admission letter.';
                }
            }
        }
    }

    actions
    {
        area(Processing)
        {
            action(Submit)
            {
                ApplicationArea = All;
                Caption = 'Submit';
                Image = SendApprovalRequest;
                ToolTip = 'Submit the application for HOD review.';
                trigger OnAction()
                var
                    AdmissionMgt: Codeunit "CHUKA Admissions Management";
                begin
                    AdmissionMgt.SubmitApplication(Rec."Application No.");
                end;
            }
            action("HOD Approve")
            {
                ApplicationArea = All;
                Caption = 'HOD Approve';
                Image = Approve;
                ToolTip = 'Record the Head of Department approval. Only possible while awaiting HOD review.';
                trigger OnAction()
                var
                    AdmissionMgt: Codeunit "CHUKA Admissions Management";
                begin
                    AdmissionMgt.ApproveAsHOD(Rec."Application No.", '');
                end;
            }
            action("HOD Reject")
            {
                ApplicationArea = All;
                Caption = 'HOD Reject';
                Image = Reject;
                ToolTip = 'Reject the application at HOD level.';
                trigger OnAction()
                var
                    AdmissionMgt: Codeunit "CHUKA Admissions Management";
                begin
                    AdmissionMgt.RejectAsHOD(Rec."Application No.", '');
                end;
            }
            action("Dean Approve")
            {
                ApplicationArea = All;
                Caption = 'Dean Approve';
                Image = Approve;
                ToolTip = 'Record the final Dean approval and admit the applicant. Only possible after HOD approval.';
                trigger OnAction()
                var
                    AdmissionMgt: Codeunit "CHUKA Admissions Management";
                begin
                    AdmissionMgt.ApproveAsDean(Rec."Application No.", '');
                end;
            }
            action("Dean Reject")
            {
                ApplicationArea = All;
                Caption = 'Dean Reject';
                Image = Reject;
                ToolTip = 'Reject the application at Dean level.';
                trigger OnAction()
                var
                    AdmissionMgt: Codeunit "CHUKA Admissions Management";
                begin
                    AdmissionMgt.RejectAsDean(Rec."Application No.", '');
                end;
            }
            action("Admit Student")
            {
                ApplicationArea = All;
                Caption = 'Admit Student';
                Image = CreateDocument;
                AccessByPermission = tabledata Customer = RM;
                ToolTip = 'Confirm admission, generate the admission letter, and leave it awaiting VC signature.';
                trigger OnAction()
                var
                    AdmissionMgt: Codeunit "CHUKA Admissions Management";
                begin
                    if not Confirm('Admit %1 and generate the admission letter for VC signature?', false, Rec."Application No.") then
                        exit;

                    AdmissionMgt.AdmitStudent(Rec."Application No.");
                    CurrPage.Update(false);
                end;
            }
        }
    }
}
