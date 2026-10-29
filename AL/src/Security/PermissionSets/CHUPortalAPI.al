/// <summary>
/// Module 12. Permissions for the Node.js integration's Business Central service
/// account ONLY.
///
/// This is the set that lets the API manage portal accounts: read the account rows,
/// create/modify them, and execute the credential procedures on codeunit 50161
/// (including GetPasswordHash). It is deliberately NOT included by any portal role
/// permission set and NOT assignable, so it cannot be handed to a human or to a
/// portal account by accident — a BC administrator assigns it to the service
/// account directly.
///
/// Standard Business Central users, permission sets and authentication are not
/// referenced here at all.
/// </summary>
permissionset 50162 "CHU Portal API"
{
    Caption = 'Chuka Portal API';
    Assignable = false;

    Permissions =
        tabledata "CHU Portal User" = RIMD,
        tabledata "Gen. Journal Line" = RIMD,
        page "CHU Portal Users" = X,
        page "CHU Portal User Card" = X,
        page "CHU API Portal User" = X,
        page "CHU API Cash Receipt Journal" = X,
        codeunit "CHU Portal User Management" = X;
}
