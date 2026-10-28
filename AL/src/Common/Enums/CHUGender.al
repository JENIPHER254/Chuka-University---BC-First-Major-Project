
/// <summary>
/// Module 3. Applicant/student gender. Value 0 exists so records can be
/// stored without forcing data the university does not collect; validation
/// can tighten this later if policy requires an explicit answer.
/// </summary>
enum 50106 "CHU Gender"
{
    Extensible = true;

    value(0; "Not Specified")
    {
        Caption = 'Not Specified';
    }
    value(1; Male)
    {
        Caption = 'Male';
    }
    value(2; Female)
    {
        Caption = 'Female';
    }
    value(3; Other)
    {
        Caption = 'Other';
    }
}
