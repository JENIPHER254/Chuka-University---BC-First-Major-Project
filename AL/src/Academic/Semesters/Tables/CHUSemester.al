
/// <summary>
/// Module 2. Semester, nested under exactly one academic year. This is the
/// design decision you should reason about: the year link deliberately lives
/// on Semester, not the other way round. A year owns several semesters as a
/// 1:N hierarchy, and every downstream flow (registration, billing) picks a
/// semester first and needs its year in the same record - a child holding a
/// pointer to its parent is the BC-idiomatic shape (like Order -> Contact).
/// A semester also carries its own dates: they can legitimately start/end
/// inside, but not coincide with, the year's dates, and only the university
/// knows that offset. Deletion is blocked once semester registrations exist
/// (Module 7) - guard added there, nothing references a semester yet.
/// </summary>
table 50136 "CHU Semester"
{
    Caption = 'Semester';
    DataClassification = CustomerContent;
    LookupPageId = "CHU Semester List";
    DrillDownPageId = "CHU Semester List";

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
        field(3; "Academic Year Code"; Code[10])
        {
            Caption = 'Academic Year Code';
            TableRelation = "CHU Academic Year";
        }
        field(4; "Start Date"; Date)
        {
            Caption = 'Start Date';

            trigger OnValidate()
            begin
                CheckDates();
            end;
        }
        field(5; "End Date"; Date)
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
        // Registration lookups pick "current semester for this year in range".
        key(YearKey; "Academic Year Code", "Start Date")
        {
        }
    }

    var
        DateOrderErr: Label 'The end date of a semester cannot precede the start date.';

    local procedure CheckDates()
    begin
        if ("Start Date" <> 0D) and ("End Date" <> 0D) and ("End Date" < "Start Date") then
            Error(DateOrderErr);
    end;
}
