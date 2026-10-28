
/// <summary>
/// Module 9. Unit registration lines with their registration context pulled
/// from the header per row. Stage/status formatted to text for stable
/// rendering.
/// </summary>
report 50159 "CHU Unit Registration List"
{
    UsageCategory = ReportsAndAnalysis;
    ApplicationArea = All;
    Caption = 'Unit Registration List';
    RDLCLayout = './src/Documents/Layouts/CHUUnitRegistrationList.rdl';

    dataset
    {
        dataitem(RegUnit; "CHU Registered Unit")
        {
            RequestFilterFields = "Registration No.", "Unit Code", Stage, Status;

            column(RegistrationNo; "Registration No.") { }
            column(UnitCode; "Unit Code") { }
            column(UnitName; "Unit Name") { }
            column(StageText; StageText) { }
            column(StudentNo; StudentNo) { }
            column(SemesterCode; SemesterCode) { }
            column(StatusText; StatusText) { }

            trigger OnAfterGetRecord()
            var
                Registration: Record "CHU Student Registration";
            begin
                if Registration.Get("Registration No.") then begin
                    StudentNo := Registration."Student No.";
                    SemesterCode := Registration."Semester Code";
                end;
                StageText := Format(Stage);
                StatusText := Format(Status);
            end;
        }
    }

    var
        StudentNo: Code[20];
        SemesterCode: Code[10];
        StageText: Text[30];
        StatusText: Text[30];
}
