
/// <summary>
/// Module 9. Semester registration list: filter registrations by student,
/// semester or status; each row carries the student and programme context
/// for the registry printout. Dates and statuses are formatted to text in
/// code so the layout never depends on regional settings.
/// </summary>
report 50158 "CHU Semester Registration List"
{
    UsageCategory = ReportsAndAnalysis;
    ApplicationArea = All;
    Caption = 'Semester Registration List';
    RDLCLayout = './src/Documents/Layouts/CHUSemesterRegistrationList.rdl';

    dataset
    {
        dataitem(Registration; "CHU Student Registration")
        {
            RequestFilterFields = "Student No.", "Semester Code", Status;

            column(RegistrationNo; "Registration No.") { }
            column(StudentNo; "Student No.") { }
            column(FullName; FullName) { }
            column(ProgrammeName; ProgrammeName) { }
            column(SemesterCode; "Semester Code") { }
            column(RegistrationDateText; RegistrationDateText) { }
            column(StatusText; StatusText) { }

            trigger OnAfterGetRecord()
            var
                Student: Record Customer;
                Programme: Record "CHU Programme";
            begin
                if Student.Get("Student No.") then begin
                    FullName := Student."CHU First Name";
                    if Student."CHU Middle Name" <> '' then
                        FullName += ' ' + Student."CHU Middle Name";
                    FullName += ' ' + Student."CHU Last Name";
                    if Programme.Get(Student."CHU Programme Code") then
                        ProgrammeName := Programme.Name;
                end;
                RegistrationDateText := Format("Registration Date");
                StatusText := Format(Status);
            end;
        }
    }

    var
        FullName: Text[200];
        ProgrammeName: Text[100];
        RegistrationDateText: Text[30];
        StatusText: Text[30];
}
