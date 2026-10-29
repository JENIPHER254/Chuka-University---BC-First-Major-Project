
/// <summary>
/// Module 9. List of admitted students, printable triage for the registry.
/// Programme and year names are looked up per row (they are Code fields on
/// the student, the human-readable names belong on the letter).
/// </summary>
report 50157 "CHU Admission List"
{
    UsageCategory = ReportsAndAnalysis;
    ApplicationArea = All;
    Caption = 'Admission List';
    RDLCLayout = './src/Documents/Layouts/CHUAdmissionList.rdl';

    dataset
    {
        dataitem(Student; Customer)
        {
            RequestFilterFields = "CHU Application No.", "CHU Programme Code", "CHU Academic Year Code";

            column(StudentNo; "No.") { }
            column(FullName; FullName) { }
            column(ProgrammeName; ProgrammeName) { }
            column(AcademicYearDesc; AcademicYearDesc) { }
            column(AdmissionDateText; AdmissionDateText) { }
            column(CustomerNo; "No.") { }

            trigger OnAfterGetRecord()
            var
                Programme: Record "CHU Programme";
                AcademicYear: Record "CHU Academic Year";
            begin
                FullName := "CHU First Name";
                if "CHU Middle Name" <> '' then
                    FullName += ' ' + "CHU Middle Name";
                FullName += ' ' + "CHU Last Name";
                if Programme.Get("CHU Programme Code") then
                    ProgrammeName := Programme.Name;
                if AcademicYear.Get("CHU Academic Year Code") then
                    AcademicYearDesc := AcademicYear.Description;
                AdmissionDateText := Format("CHU Admission Date");
            end;
        }
    }

    var
        FullName: Text[200];
        ProgrammeName: Text[100];
        AcademicYearDesc: Text[100];
        AdmissionDateText: Text[30];
}
