
/// <summary>
/// Module 2. Qualification Level of a CHU Programme, ordered from Certificate
/// to Doctorate so app entry-requirement logic (Module 3) can compare levels
/// if needed: an applicant's entry qualification must reach the programme
/// level. Values 0..4 are ordinal, not just labels - do not re-order them
/// once data exists.
/// </summary>
enum 50105 "CHU Qualification Level"
{
    Extensible = true;

    value(0; Certificate)
    {
        Caption = 'Certificate';
    }
    value(1; Diploma)
    {
        Caption = 'Diploma';
    }
    value(2; Degree)
    {
        Caption = 'Degree';
    }
    value(3; Masters)
    {
        Caption = 'Masters';
    }
    value(4; Doctorate)
    {
        Caption = 'Doctorate';
    }
}
