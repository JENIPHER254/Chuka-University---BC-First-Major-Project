
/// <summary>
/// Module 3. Lifecycle of the application fee. A Not Paid application
/// cannot be submitted (design decision, see Application Management
/// codeunit); Paid/Waived both open the approval path.
/// </summary>
enum 50107 "CHU Application Fee Status"
{
    Extensible = true;

    value(0; "Not Paid")
    {
        Caption = 'Not Paid';
    }
    value(1; Paid)
    {
        Caption = 'Paid';
    }
    value(2; Waived)
    {
        Caption = 'Waived';
    }
}
