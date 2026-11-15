
/// <summary>
/// Tell Me search target for running the smoke tests without any external
/// tooling. Pure trigger surface — every check lives in the test codeunit.
/// Covers the eight compilable scenarios (no posting required). The full
/// Microsoft Test Framework layer still waits on the Tests-TestFramework
/// symbols described in docs/testing-guide.md.
/// </summary>
page 50109 "CHU Smoke Test Runner"
{
    Caption = 'Chuka Smoke Test Runner (Test Company Only!)';
    PageType = Card;
    UsageCategory = Administration;
    ApplicationArea = All;
    Editable = false;

    layout
    {
        area(Content)
        {
            group(Info)
            {
                ShowCaption = false;
                field(Explanation; ExplanationText)
                {
                    ApplicationArea = All;
                    Editable = false;
                    MultiLine = true;
                }
            }
        }
    }

    actions
    {
        area(Processing)
        {
            action(RunTests)
            {
                ApplicationArea = All;
                Caption = 'Run All Smoke Tests';
                Image = Approve;
                ToolTip = 'Runs the eight smoke scenarios and cleans up its test data (TST prefixes). Use only in a test company.';

                trigger OnAction()
                var
                    Tests: Codeunit "CHUKA Smoke Tests";
                begin
                    Tests.RunAll();
                end;
            }
        }
    }

    var
        ExplanationText: Label 'Runs: submission validation; HOD-before-Dean ordering; duplicate admission block; duplicate unit registration block; payment threshold blocking for an unpaid semester; partial-payment threshold pass; stage and data guards; API error paths. All created data uses TST prefixes and is cleaned up. Use in a TEST company only — running this in a live company will create and delete records (including a standard Customer and a synthetic Cust. Ledger Entry row).';
}
