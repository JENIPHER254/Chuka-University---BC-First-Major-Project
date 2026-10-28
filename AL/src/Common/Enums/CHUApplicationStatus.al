
/// <summary>
/// Lifecycle of a student application through the sequential approval flow.
/// Consumed by: Application table (later phase), approval codeunits, API pages.
/// Values are a closed set; appending new values later is backward-compatible
/// because existing data keeps its ordinal.
/// </summary>
enum 50101 "CHU Application Status"
{
    Extensible = true;

    value(0; Draft)
    {
        Caption = 'Draft';
    }
    value(1; Submitted)
    {
        Caption = 'Submitted';
    }
    value(2; "HOD Approved")
    {
        Caption = 'HOD Approved';
    }
    value(3; Rejected)
    {
        Caption = 'Rejected';
    }
    value(4; Approved)
    {
        Caption = 'Approved';
    }
}
