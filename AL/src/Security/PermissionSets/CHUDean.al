
/// <summary>
/// Module 10. Dean: final approval (which triggers admission in the same
/// transaction) and Dean-level rejection. Execute on the Dean codeunit
/// only; order enforcement still lives in the code itself, so even an
/// over-permissioned user cannot approve before the HOD.
/// </summary>
permissionset 50171 "CHU DEAN"
{
    Caption = 'Chuka Dean';
    Assignable = true;
    IncludedPermissionSets = "CHU Master Data Read";

    Permissions =
        tabledata "CHU Application" = RIM,
        tabledata "CHU Student" = RI,
        page "CHU Application" = X,
        page "CHU Application List" = X,
        page "CHU Student" = X,
        page "CHU Student List" = X,
        codeunit "CHU Dean Approval" = X;
}
