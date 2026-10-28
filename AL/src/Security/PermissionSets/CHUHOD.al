
/// <summary>
/// Module 10. Head of Department: review and approve/reject submitted
/// applications. Execute rights on the HOD codeunit ONLY — the Dean
/// codeunit is not reachable with this set, which is the object-level
/// separation of duties. Read access to students is needed to see who a
/// decision admits.
/// </summary>
permissionset 50170 "CHU HOD"
{
    Caption = 'Chuka Head of Department';
    Assignable = true;
    IncludedPermissionSets = "CHU Master Data Read";

    Permissions =
        tabledata "CHU Application" = RIM,
        tabledata "CHU Student" = R,
        page "CHU Application" = X,
        page "CHU Application List" = X,
        codeunit "CHU HOD Approval" = X;
}
