pageextension 50198 "CHU Customer Card Extension" extends "Customer Card"
{
    layout
    {
        addafter(Name)
        {
            field("CHU First Name"; Rec."CHU First Name")
            {
                ApplicationArea = All;
            }
            field("CHU Middle Name"; Rec."CHU Middle Name")
            {
                ApplicationArea = All;
            }
            field("CHU Last Name"; Rec."CHU Last Name")
            {
                ApplicationArea = All;
            }
        }
        addafter("Phone No.")
        {
            field("CHU Date of Birth"; Rec."CHU Date of Birth")
            {
                ApplicationArea = All;
            }
            field("CHU Gender"; Rec."CHU Gender")
            {
                ApplicationArea = All;
            }
            field("CHU National ID No."; Rec."CHU National ID No.")
            {
                ApplicationArea = All;
            }
        }
        addlast(General)
        {
            group("CHU Academic Details")
            {
                Caption = 'University Academic Details';
                field("CHU Programme Code"; Rec."CHU Programme Code")
                {
                    ApplicationArea = All;
                }
                field("CHU Academic Year Code"; Rec."CHU Academic Year Code")
                {
                    ApplicationArea = All;
                }
                field("CHU Application No."; Rec."CHU Application No.")
                {
                    ApplicationArea = All;
                }
                field("CHU Admission Date"; Rec."CHU Admission Date")
                {
                    ApplicationArea = All;
                }
                field("CHU Student Blocked"; Rec."CHU Student Blocked")
                {
                    ApplicationArea = All;
                }
            }
        }
    }
}

pageextension 50197 "CHU Customer List Extension" extends "Customer List"
{
    layout
    {
        addafter(Name)
        {
            field("CHU Application No."; Rec."CHU Application No.")
            {
                ApplicationArea = All;
            }
            field("CHU Programme Code"; Rec."CHU Programme Code")
            {
                ApplicationArea = All;
            }
            field("CHU Academic Year Code"; Rec."CHU Academic Year Code")
            {
                ApplicationArea = All;
            }
        }
    }
}
