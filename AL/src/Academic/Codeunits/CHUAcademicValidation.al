
/// <summary>
/// Module 2. Shared academic checks used by later modules. Kept as a
/// codeunit - not table procedures - because the checks are cross-table
/// (unit-in-programme spans two tables) and callers in registration and
/// application code must not build ad hoc record scans against master data.
/// Grows with each phase; stays small and focused per the master rules.
/// </summary>
codeunit 50120 "CHU Academic Validation"
{
    Access = Public;

    /// <summary>
    /// True when the unit is allocated to the programme at any stage.
    /// Module 7 calls this before allowing a unit registration; a blocked
    /// unit or one outside the programme (outside an explicit elective
    /// group, once introduced) must fail here.
    /// </summary>
    procedure UnitInProgrammeExists(ProgrammeCode: Code[10]; UnitCode: Code[10]): Boolean
    var
        ProgUnit: Record "CHU Programme Unit";
    begin
        ProgUnit.SetRange("Programme Code", ProgrammeCode);
        ProgUnit.SetRange("Unit Code", UnitCode);
        exit(not ProgUnit.IsEmpty());
    end;
}
