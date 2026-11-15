
/// <summary>
/// Module 10. Finance Officer: generates invoices and credit memos via the
/// registration/billing codeunit and reviews links. Posting itself is done on
/// the STANDARD Sales pages, which this permission set does not grant — that
/// is the standard finance permission sets' domain, keeping custom extensions
/// compositional with the base product.
/// </summary>
permissionset 50173 "CHU FINANCE"
{
    Caption = 'Chuka Finance Officer';
    Assignable = true;
    IncludedPermissionSets = "CHU Master Data Read";

    Permissions =
        tabledata Customer = R,
        tabledata "Gen. Journal Line" = R,
        tabledata "CHU Charge" = RIMD,
        tabledata "CHU Invoice Link" = RIMD,
        tabledata "CHU Student Registration" = R,
        tabledata "CHU Registered Unit" = R,
        page "CHU Charge" = X,
        page "CHU Charge List" = X,
        page "CHU Invoice Link List" = X,
        page "CHU API Cash Receipt Journal" = X,
        page "CHU Student List" = X,
        codeunit "CHUKA Registration Management" = X;
}
