
/// <summary>
/// Module 10. Registrar: manages academic master data and semester/unit
/// registration. Read-only on students and charges; no billing powers.
/// </summary>
permissionset 50172 "CHU REGISTRAR"
{
    Caption = 'Chuka Registrar';
    Assignable = true;
    IncludedPermissionSets = "CHU Master Data Read";

    Permissions =
        tabledata Customer = RM,
        tabledata "CHU Application" = RM,
        tabledata "CHU Student Registration" = RIMD,
        tabledata "CHU Registered Unit" = RIMD,
        tabledata "CHU Charge" = R,
        tabledata "CHU Invoice Link" = R,
        tabledata "CHU Programme" = RIMD,
        tabledata "CHU Academic Year" = RIMD,
        tabledata "CHU Semester" = RIMD,
        tabledata "CHU Unit" = RIMD,
        page "CHU Student" = X,
        page "CHU Student List" = X,
        page "CHU Application" = X,
        page "CHU Application List" = X,
        page "CHU Student Registration" = X,
        page "CHU Student Registration List" = X,
        page "CHU Registered Units" = X,
        page "CHU Registered Units List" = X,
        codeunit "CHUKA Registration Management" = X,
        codeunit "CHUKA Admissions Management" = X,
        report "CHU Admission Letter" = X;
}
