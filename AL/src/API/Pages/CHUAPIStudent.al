
/// <summary>
/// Module 11. Admitted students, read-only. Applicant Customer cards are created
/// at application time but remain outside this entity until admitted.
/// </summary>
page 50188 "CHU API Student"
{
    PageType = API;
    Caption = 'Student';
    APIPublisher = 'chukauniversity';
    APIGroup = 'admissions';
    APIVersion = 'v1.0';
    EntityName = 'student';
    EntitySetName = 'students';
    SourceTable = Customer;
    SourceTableView = where("CHU Application No." = filter(<> ''), "CHU Admission Status" = filter(<> "Not Admitted"));
    DelayedInsert = false;
    InsertAllowed = false;
    DeleteAllowed = false;
    ModifyAllowed = false;
    UsageCategory = None;
    ODataKeyFields = "No.";

    layout
    {
        area(Content)
        {
            repeater(Group)
            {
                field(no; Rec."No.") { }
                field(firstName; Rec."CHU First Name") { }
                field(middleName; Rec."CHU Middle Name") { }
                field(lastName; Rec."CHU Last Name") { }
                field(dateOfBirth; Rec."CHU Date of Birth") { }
                field(gender; Rec."CHU Gender") { }
                field(nationalIdNo; Rec."CHU National ID No.") { }
                field(email; Rec."E-Mail") { }
                field(phoneNo; Rec."Phone No.") { }
                field(programmeCode; Rec."CHU Programme Code") { }
                field(academicYearCode; Rec."CHU Academic Year Code") { }
                field(customerNo; Rec."No.") { }
                field(applicationNo; Rec."CHU Application No.") { }
                field(admissionDate; Rec."CHU Admission Date") { }
                field(blocked; Rec."CHU Student Blocked") { }
                field(admissionStatus; Rec."CHU Admission Status") { }
            }
        }
    }
}
