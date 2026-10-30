/// <summary>
/// University student data stored on the standard Business Central Customer.
/// A student is identified by a non-blank Application No.; the Customer No.
/// remains the admission number and is also the receivables account.
/// </summary>
tableextension 50199 "CHU Customer Extension" extends Customer
{
    fields
    {
        field(50100; "CHU First Name"; Text[50])
        {
            Caption = 'First Name';
            DataClassification = EndUserIdentifiableInformation;
        }
        field(50101; "CHU Middle Name"; Text[50])
        {
            Caption = 'Middle Name';
            DataClassification = EndUserIdentifiableInformation;
        }
        field(50102; "CHU Last Name"; Text[50])
        {
            Caption = 'Last Name';
            DataClassification = EndUserIdentifiableInformation;
        }
        field(50103; "CHU Date of Birth"; Date)
        {
            Caption = 'Date of Birth';
            DataClassification = CustomerContent;
        }
        field(50104; "CHU Gender"; Enum "CHU Gender")
        {
            Caption = 'Gender';
        }
        field(50105; "CHU National ID No."; Code[20])
        {
            Caption = 'National ID No.';
            DataClassification = EndUserIdentifiableInformation;
        }
        field(50106; "CHU Programme Code"; Code[10])
        {
            Caption = 'Programme Code';
            TableRelation = "CHU Programme";
        }
        field(50107; "CHU Academic Year Code"; Code[10])
        {
            Caption = 'Academic Year Code';
            TableRelation = "CHU Academic Year";
        }
        field(50108; "CHU Application No."; Code[20])
        {
            Caption = 'Application No.';
            TableRelation = "CHU Application";
        }
        field(50109; "CHU Admission Date"; Date)
        {
            Caption = 'Admission Date';
        }
        field(50110; "CHU Student Blocked"; Boolean)
        {
            Caption = 'Student Blocked';
        }
        field(50111; "CHU Admission Status"; Enum "CHU Admission Status")
        {
            Caption = 'Admission Status';
        }
    }

    keys
    {
        key(CHUApplicationKey; "CHU Application No.")
        {
        }
        key(CHUNationalIDKey; "CHU National ID No.")
        {
        }
    }
}
