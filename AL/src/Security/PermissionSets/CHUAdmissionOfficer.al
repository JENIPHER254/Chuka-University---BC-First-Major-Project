
/// <summary>
/// Module 10. Admissions Officer: creates and submits applications, sees
/// master data and students read-only, and has no approval rights at all.
/// Read access to setup lets number generation look up series; the officer
/// cannot CHANGE setup (that is Administrator-only).
/// </summary>
permissionset 50169 "CHU ADM OFFICER"
{
    Caption = 'Chuka Admissions Officer';
    Assignable = true;
    IncludedPermissionSets = "CHU Master Data Read";

    Permissions =
        tabledata "CHU Application" = RIMD,
        tabledata "CHU Student" = R,
        tabledata "CHU University Setup" = R,
        page "CHU Application" = X,
        page "CHU Application List" = X,
        codeunit "CHU Application Management" = X;
}
