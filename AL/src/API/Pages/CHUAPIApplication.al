
/// <summary>
/// Module 11. studentApplications entity. Status/approval audit fields are
/// exposed read-only; inserts/deletes are DISABLED here — applications are
/// proposed through Administration Center forms or the operations codeunit
/// because submission has fee+duplicate+programme rules that a raw OData
/// write would bypass.
/// </summary>
page 50187 "CHU API Application"
{
    PageType = API;
    Caption = 'Student Application';
    APIPublisher = 'chukauniversity';
    APIGroup = 'admissions';
    APIVersion = 'v1.0';
    EntityName = 'studentApplication';
    EntitySetName = 'studentApplications';
    SourceTable = "CHU Application";
    DelayedInsert = false;
    InsertAllowed = false;
    DeleteAllowed = false;
    ModifyAllowed = false;
    UsageCategory = None;
    ODataKeyFields = "Application No.";

    layout
    {
        area(Content)
        {
            repeater(Group)
            {
                field(applicationNo; Rec."Application No.") { }
                field(firstName; Rec."First Name") { }
                field(middleName; Rec."Middle Name") { }
                field(lastName; Rec."Last Name") { }
                field(dateOfBirth; Rec."Date of Birth") { }
                field(gender; Rec.Gender) { }
                field(nationalIdNo; Rec."National ID No.") { }
                field(passportNo; Rec."Passport No.") { }
                field(email; Rec.Email) { }
                field(phoneNo; Rec."Phone No.") { }
                field(parentGuardianName; Rec."Parent/Guardian Name") { }
                field(parentGuardianPhone; Rec."Parent/Guardian Phone") { }
                field(programmeCode; Rec."Programme Code") { }
                field(academicYearCode; Rec."Academic Year Code") { }
                field(applicationDate; Rec."Application Date") { }
                field(applicationFeeStatus; Rec."Application Fee Status") { }
                field(paymentCode; Rec."Payment Code") { }
                field(paymentDate; Rec."Payment Date") { }
                field(paymentAmount; Rec."Payment Amount") { }
                field(status; Rec.Status) { }
                field(hodApprovedBy; Rec."HOD Approved By") { }
                field(hodApprovalDate; Rec."HOD Approval Date") { }
                field(hodComments; Rec."HOD Comments") { }
                field(deanApprovedBy; Rec."Dean Approved By") { }
                field(deanApprovalDate; Rec."Dean Approval Date") { }
                field(deanComments; Rec."Dean Comments") { }
                field(rejectedBy; Rec."Rejected By") { }
                field(rejectionDate; Rec."Rejection Date") { }
                field(rejectionReason; Rec."Rejection Reason") { }
                field(admissionLetterIssued; Rec."Admission Letter Issued") { }
                field(admissionLetterIssuedBy; Rec."Admission Letter Issued By") { }
                field(admissionLetterIssuedDate; Rec."Admission Letter Issued Date") { }
                field(admissionLetterSigned; Rec."Admission Letter Signed") { }
                field(admissionLetterSignedBy; Rec."Admission Letter Signed By") { }
                field(admissionLetterSignedDate; Rec."Admission Letter Signed Date") { }
            }
        }
    }
}
