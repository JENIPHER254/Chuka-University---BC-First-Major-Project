
/// <summary>
/// What a student charge bills against. Restricted to types with a fully
/// implemented billing path in the extension: G/L accounts post directly on
/// the invoice line; items require inventory and pricing setup.
/// More types (e.g. Fixed Asset) must NOT be added until their billing and
/// posting behavior exists - see Module 6 rules.
/// </summary>
enum 50104 "CHU Charge Account Type"
{
    Extensible = true;

    value(0; "G/L Account")
    {
        Caption = 'G/L Account';
    }
    value(1; Item)
    {
        Caption = 'Item';
    }
}
