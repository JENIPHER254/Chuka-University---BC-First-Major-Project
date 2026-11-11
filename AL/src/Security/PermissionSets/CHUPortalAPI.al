/// <summary>
/// Module 12. Permissions for the Node.js integration's Business Central service
/// account ONLY.
///
/// This set lets the API create public applications and their pending Customers,
/// bootstrap the required University Setup number series, manage portal accounts,
/// and execute the credential procedures on codeunit 50161. It is not included
/// by any human portal role permission set; a BC administrator assigns it only
/// to the non-interactive API service account.
///
/// Standard Business Central users, permission sets and authentication are not
/// referenced here at all.
/// </summary>
permissionset 50162 "CHU Portal API"
{
    Caption = 'Chuka Portal API';
    Assignable = true;

    Permissions =
        tabledata "CHU Portal User" = RIMD,
        tabledata "Gen. Journal Line" = RIMD,
        tabledata "CHU Application" = RIM,
        tabledata "CHU Programme" = R,
        tabledata "CHU Academic Year" = R,
        tabledata "CHU University Setup" = RIM,
        tabledata Customer = RIM,
        tabledata "Customer Posting Group" = R,
        tabledata "Gen. Business Posting Group" = R,
        tabledata "VAT Business Posting Group" = R,
        tabledata "No. Series" = RIM,
        tabledata "No. Series Line" = RIM,
        tabledata "Gen. Journal Template" = RIM,
        tabledata "Gen. Journal Batch" = RIM,
        codeunit "CHU Application Intake" = X,
        codeunit "CHU Admission Management" = X,
        codeunit "CHU Setup Management" = X,
        codeunit "No. Series" = X,
        codeunit "CHU Admissions API" = X,
        page "CHU Portal Users" = X,
        page "CHU Portal User Card" = X,
        page "CHU API Portal User" = X,
        page "CHU API Cash Receipt Journal" = X,
        codeunit "CHU Portal User Management" = X;
}
