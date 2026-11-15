
/// <summary>
/// Module 1. Card page for the singleton University Setup record.
/// PageType=Card (single record), Insert/Delete disallowed so the singleton
/// cannot be duplicated or dropped from the UI bootstrap path lives in the
/// codeunit. A shortcut to the standard No. Series list lets the
/// administrator set up series without hunting for it via Tell me.
/// </summary>
page 50111 "CHU University Setup"
{
    Caption = 'University Setup';
    PageType = Card;
    SourceTable = "CHU University Setup";
    Editable = true;
    InsertAllowed = false;
    DeleteAllowed = false;
    UsageCategory = Administration;
    ApplicationArea = All;

    layout
    {
        area(Content)
        {
            group(NumberSeries)
            {
                Caption = 'Number Series';

                field("Application No. Series"; Rec."Application No. Series")
                {
                    ApplicationArea = All;
                    ToolTip = 'Series used when a new student application is created.';
                }
                field("Admission No. Series"; Rec."Admission No. Series")
                {
                    ApplicationArea = All;
                    ToolTip = 'Series used when an admitted student is assigned an admission number.';
                }
                field("Registration No. Series"; Rec."Registration No. Series")
                {
                    ApplicationArea = All;
                    ToolTip = 'Series used when a semester registration is created.';
                }
            }
            group(PostingDefaults)
            {
                Caption = 'Customer Creation Defaults';

                field("Default Customer Posting Group"; Rec."Default Customer Posting Group")
                {
                    ApplicationArea = All;
                    ToolTip = 'Customer Posting Group assigned to students created as customers.';
                }
                field("Default Gen. Bus. Posting Grp."; Rec."Default Gen. Bus. Posting Grp.")
                {
                    ApplicationArea = All;
                    ToolTip = 'General Business Posting Group assigned to students created as customers.';
                }
                field("Default VAT Bus. Posting Group"; Rec."Default VAT Bus. Posting Group")
                {
                    ApplicationArea = All;
                    ToolTip = 'VAT Business Posting Group assigned to students created as customers.';
                }
            }
            group(Payments)
            {
                Caption = 'Payments and Fees';

                field("Default Upfront Payment %"; Rec."Default Upfront Payment %")
                {
                    ApplicationArea = All;
                    ToolTip = 'Portion of fees a student must pay before unit registration is permitted.';
                }
                field("Application Fee"; Rec."Application Fee")
                {
                    ApplicationArea = All;
                    ToolTip = 'Fee charged for a student application.';
                }
                field("Application Fee Account"; Rec."Application Fee Account")
                {
                    ApplicationArea = All;
                    ToolTip = 'G/L account that the application fee can be invoiced to.';
                }
                field("Cash Receipt Journal Template"; Rec."Cash Receipt Journal Template")
                {
                    ApplicationArea = All;
                    ToolTip = 'Cash Receipt journal template used for application fee receipts.';
                }
                field("Cash Receipt Journal Batch"; Rec."Cash Receipt Journal Batch")
                {
                    ApplicationArea = All;
                    ToolTip = 'Cash Receipt journal batch used for application fee receipts.';
                }
                field("Application Fee Bank Account"; Rec."Application Fee Bank Account")
                {
                    ApplicationArea = All;
                    ToolTip = 'Bank account debited by application fee receipts.';
                }
            }
            group(Signatory)
            {
                Caption = 'Signatory';

                field("VC Signatory Name"; Rec."VC Signatory Name")
                {
                    ApplicationArea = All;
                    ToolTip = 'Name printed on admission letters as signatory.';
                }
                field("VC Signatory Title"; Rec."VC Signatory Title")
                {
                    ApplicationArea = All;
                    ToolTip = 'Title printed under the signatory name on admission letters.';
                }
            }
        }
    }

    actions
    {
        area(Navigation)
        {
            action(NumberSeriesList)
            {
                ApplicationArea = All;
                Caption = 'Number Series';
                Image = NumberSetup;
                ToolTip = 'Open the standard Number Series list to create or edit series.';
                RunObject = page "No. Series";
            }

            action(CreateDefaultNumberSeries)
            {
                ApplicationArea = All;
                Caption = 'Create Default Number Series';
                Image = NumberSetup;
                ToolTip = 'Create the CHUAPP, CHUADM and CHUREG series and fill in any blank series field. Existing values are kept.';

                trigger OnAction()
                var
                    SetupMgt: Codeunit "CHUKA Setup Management";
                begin
                    SetupMgt.ApplyDefaultNumberSeries();
                    CurrPage.Update(false);
                end;
            }
        }
    }

    trigger OnOpenPage()
    var
        SetupMgt: Codeunit "CHUKA Setup Management";
    begin
        // Materials the singleton if it does not exist yet, then the page
        // reads it as its Rec. This is why the card can open with the 50%
        // default already filled in on a blank company.
        SetupMgt.EnsureSetupRecord();
        if not Rec.Get() then
            CurrPage.Close();
    end;
}
