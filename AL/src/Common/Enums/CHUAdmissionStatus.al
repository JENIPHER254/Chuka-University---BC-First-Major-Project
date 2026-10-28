
/// <summary>
/// State of the admission process for an approved application.
/// 'Completed' is set only after the standard Customer record exists, so
/// billing logic can rely on a customer being present.
/// </summary>
enum 50102 "CHU Admission Status"
{
    Extensible = true;

    value(0; "Not Admitted")
    {
        Caption = 'Not Admitted';
    }
    value(1; "In Progress")
    {
        Caption = 'In Progress';
    }
    value(2; Completed)
    {
        Caption = 'Completed';
    }
    value(3; Cancelled)
    {
        Caption = 'Cancelled';
    }
}
