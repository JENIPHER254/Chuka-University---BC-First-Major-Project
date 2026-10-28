
/// <summary>
/// State of a semester or unit registration.
/// 'Open' means created but not committed; payment-threshold and eligibility
/// checks run at the moment of transition to 'Registered' (Module 7 rule:
/// recheck at the point of registration, not when the page was opened).
/// </summary>
enum 50103 "CHU Registration Status"
{
    Extensible = true;

    value(0; Open)
    {
        Caption = 'Open';
    }
    value(1; Registered)
    {
        Caption = 'Registered';
    }
    value(2; Cancelled)
    {
        Caption = 'Cancelled';
    }
}
