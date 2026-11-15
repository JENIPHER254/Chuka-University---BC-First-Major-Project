
/// <summary>
/// Module 10. Head of Department: review and approve/reject submitted
/// applications. The admissions codeunit holds the whole application
/// lifecycle, so the HOD stage is guarded by the application status rather
/// than by a separate object. Read access to students is needed to see who a
/// decision admits.
/// </summary>
permissionset 50170 "CHU HOD"
{
    Caption = 'Chuka Head of Department';
    Assignable = true;
    IncludedPermissionSets = "CHU Master Data Read";

    Permissions =
        tabledata "CHU Application" = RIM,
        tabledata Customer = R,
        page "CHU Application" = X,
        page "CHU Application List" = X,
        codeunit "CHUKA Admissions Management" = X;
}
