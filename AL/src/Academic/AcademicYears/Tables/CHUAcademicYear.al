
/// <summary>
/// Module 2. Academic year, e.g. code 2025/2026. Semesters belong to one
/// academic year (see 50136), so this is the top of the period hierarchy:
/// Application (Module 3) stores the year, registration (Module 7) reaches
/// it through the semester.
/// Deletion is blocked while semesters reference the year.
/// </summary>
table 50133 "CHU Academic Year"
{
    Caption = 'Academic Year';
    DataClassification = CustomerContent;
    LookupPageId = "CHU Academic Year List";
    DrillDownPageId = "CHU Academic Year List";

    fields
    {
        field(1; "Code"; Code[10])
        {
            Caption = 'Code';
            DataClassification = CustomerContent;
            NotBlank = true;
        }
        field(2; Description; Text[100])
        {
            Caption = 'Description';
            DataClassification = CustomerContent;
        }
        field(3; "Start Date"; Date)
        {
            Caption = 'Start Date';

            trigger OnValidate()
            begin
                CheckDates();
            end;
        }
        field(4; "End Date"; Date)
        {
            Caption = 'End Date';

            trigger OnValidate()
            begin
                CheckDates();
            end;
        }
    }

    keys
    {
        key(PK; "Code")
        {
            Clustered = true;
        }
    }

    // Trigger-level label: errors typed once, reused from both date triggers.
    var
        DateOrderErr: Label 'The end date of an academic year cannot precede the start date.';

    local procedure CheckDates()
    begin
        if ("Start Date" <> 0D) and ("End Date" <> 0D) and ("End Date" < "Start Date") then
            Error(DateOrderErr);
    end;

    trigger OnDelete()
    var
        Semester: Record "CHU Semester";
    begin
        Semester.SetRange("Academic Year Code", Code);
        if not Semester.IsEmpty() then
            Error('You cannot delete academic year %1 while semesters belong to it. Delete or move those semesters first.', Code);
    end;
}
