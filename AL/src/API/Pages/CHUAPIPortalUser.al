/// <summary>
/// Module 12. Read-only API page for portal accounts (entity set `portalUsers`),
/// the surface the Node.js API uses to list accounts and to re-check a token's
/// account on every request.
///
/// `Password Hash` is deliberately absent. Credential material is readable only
/// through the privileged `GetPasswordHash` action on codeunit 50193, which is
/// granted to the integration's permission set and nothing else.
///
/// Keys are the email address: it is the login identifier and is unique. The GUID
/// `id` is exposed for the API's response and for logging.
/// </summary>
page 50179 "CHU API Portal User"
{
    PageType = API;
    Caption = 'Portal User';
    APIPublisher = 'chukauniversity';
    APIGroup = 'admissions';
    APIVersion = 'v1.0';
    EntityName = 'portalUser';
    EntitySetName = 'portalUsers';
    SourceTable = "CHU Portal User";
    DelayedInsert = false;
    InsertAllowed = false;
    DeleteAllowed = false;
    ModifyAllowed = false;
    UsageCategory = None;
    ODataKeyFields = Email;

    layout
    {
        area(Content)
        {
            repeater(Group)
            {
                field(id; Rec.Id) { }
                field(email; Rec.Email) { }
                field(name; Rec.Name) { }
                field(role; Rec.Role) { }
                field(department; Rec.Department) { }
                field(faculty; Rec.Faculty) { }
                field(phoneNo; Rec."Phone No.") { }
                field(active; Rec.Active) { }
                field(customerNo; Rec."Customer No.") { }
                field(tokenVersion; Rec."Token Version") { }
                field(passwordChangedAt; Rec."Password Changed At") { }
                field(lastLoginAt; Rec."Last Login At") { }
                field(createdAt; Rec."Created At") { }
            }
        }
    }
}
