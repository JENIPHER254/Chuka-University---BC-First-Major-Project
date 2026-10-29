
/// <summary>
/// Module 9. Admission letter for one student (filter on Student No.). The
/// letter text is RDLC layout, not code: signatory details come from
/// University Setup so the VC can change without touching AL. Layout path
/// is relative to project root as is standard.
/// </summary>
report 50156 "CHU Admission Letter"
{
    UsageCategory = Documents;
    ApplicationArea = All;
    Caption = 'Admission Letter';
    RDLCLayout = './src/Documents/Layouts/CHUAdmissionLetter.rdl';

    dataset
    {
        dataitem(Student; Customer)
        {
            RequestFilterFields = "No.";

            column(StudentNo; "No.") { }
            column(FullName; FullName) { }
            column(ProgrammeName; ProgrammeName) { }
            column(AcademicYearDesc; AcademicYearDesc) { }
            column(AdmissionDateText; AdmissionDateText) { }
            column(VCName; VCName) { }
            column(VCTitle; VCTitle) { }

            trigger OnAfterGetRecord()
            var
                Programme: Record "CHU Programme";
                AcademicYear: Record "CHU Academic Year";
                UnivSetup: Record "CHU University Setup";
            begin
                FullName := "CHU First Name";
                if "CHU Middle Name" <> '' then
                    FullName += ' ' + "CHU Middle Name";
                FullName += ' ' + "CHU Last Name";
                if Programme.Get("CHU Programme Code") then
                    ProgrammeName := Programme.Name;
                if AcademicYear.Get("CHU Academic Year Code") then
                    AcademicYearDesc := AcademicYear.Description;
                if UnivSetup.Get() then begin
                    VCName := UnivSetup."VC Signatory Name";
                    VCTitle := UnivSetup."VC Signatory Title";
                end;
                AdmissionDateText := Format("CHU Admission Date");
            end;
        }
    }

    var
        FullName: Text[200];
        ProgrammeName: Text[100];
        AcademicYearDesc: Text[100];
        AdmissionDateText: Text[30];
        VCName: Text[100];
        VCTitle: Text[100];
}
