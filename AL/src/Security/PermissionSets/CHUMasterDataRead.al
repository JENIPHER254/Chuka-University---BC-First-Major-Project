
/// <summary>
/// Module 10. Read-only access to academic master data, included by every
/// role permission set via IncludedPermissionSets so the list stays in one
/// place. Write access is granted separately to the Registrar and Administrator.
/// </summary>
permissionset 50175 "CHU Master Data Read"
{
    Caption = 'Chuka Master Data Read';
    Assignable = false;

    Permissions =
        tabledata "CHU Programme" = R,
        tabledata "CHU Academic Year" = R,
        tabledata "CHU Semester" = R,
        tabledata "CHU Unit" = R,
        tabledata "CHU Programme Unit" = R,
        page "CHU Programme" = X,
        page "CHU Programme List" = X,
        page "CHU Academic Year" = X,
        page "CHU Academic Year List" = X,
        page "CHU Semester" = X,
        page "CHU Semester List" = X,
        page "CHU Unit" = X,
        page "CHU Unit List" = X,
        page "CHU Programme Units" = X,
        page "CHU Programme Units List" = X;
}
