
/// <summary>
/// Module 10. Administrator: full rights over all extension objects,
/// including University Setup and master data maintenance. Deliberately
/// NOT included in the working roles: setup changes are rare and powerful.
/// </summary>
permissionset 50174 "CHU ADMIN"
{
    Caption = 'Chuka Administrator';
    Assignable = true;
    IncludedPermissionSets = "CHU Master Data Read";

    Permissions =
        tabledata "CHU University Setup" = RIMD,
        tabledata "CHU Programme" = RIMD,
        tabledata "CHU Academic Year" = RIMD,
        tabledata "CHU Semester" = RIMD,
        tabledata "CHU Unit" = RIMD,
        tabledata "CHU Programme Unit" = RIMD,
        tabledata "CHU Application" = RIMD,
        tabledata Customer = RIMD,
        tabledata "Gen. Journal Line" = R,
        tabledata "CHU Charge" = RIMD,
        tabledata "CHU Student Registration" = RIMD,
        tabledata "CHU Registered Unit" = RIMD,
        tabledata "CHU Invoice Link" = RIMD,
        page "CHU University Setup" = X,
        page "CHU Application" = X,
        page "CHU Application List" = X,
        page "CHU Student" = X,
        page "CHU Student List" = X,
        page "CHU API Cash Receipt Journal" = X,
        page "CHU Charge" = X,
        page "CHU Charge List" = X,
        page "CHU Student Registration" = X,
        page "CHU Student Registration List" = X,
        page "CHU Registered Units" = X,
        page "CHU Registered Units List" = X,
        page "CHU Invoice Link List" = X,
        codeunit "CHU Setup Management" = X,
        codeunit "CHU Application Management" = X,
        codeunit "CHU HOD Approval" = X,
        codeunit "CHU Dean Approval" = X,
        codeunit "CHU Admission Management" = X,
        codeunit "CHU Registration Management" = X,
        codeunit "CHU Finance Management" = X;
}
