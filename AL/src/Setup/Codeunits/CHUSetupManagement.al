/// <summary>
/// Module 1. All access to University Setup funnels through this codeunit so
/// the singleton bootstrap exists in exactly one place, and the mandatory
/// gates (CheckApplicationSetup / CheckAdmissionSetup / CheckRegistrationSetup)
/// can be reused by every later module - application creation, admission,
/// registration, billing - instead of each re-implementing its own validation
/// (the duplication the master rules forbid).
///
/// The gate is split by phase on purpose: creating a Draft application needs
/// nothing but the application number series, while admitting a student needs
/// the admission series and the customer posting groups, and registering units
/// needs the registration series. A single all-or-nothing gate made a blank
/// posting group block public application intake, which is configuration the
/// applicant cannot act on.
/// </summary>
codeunit 50112 "CHU Setup Management"
{
    Access = Public;

    /// <summary>
    /// Returns a set of the setup record, lazy-inserting a default row on
    /// first use (standard BC setup pattern: Init fills defaults like the
    /// 50% upfront threshold, then Insert materializes the singleton).
    ///
    /// A fresh company leaves every field blank, which used to make the first
    /// application fail with "Application No. Series must have a value". The
    /// insert path therefore seeds the extension's own number series
    /// (CHUAPP/CHUADM/CHUREG) and writes them into the blank series fields, so
    /// the extension works out of the box. Values an administrator set are
    /// never overwritten: seeding only fills blanks.
    /// </summary>
    procedure GetSetup(): Record "CHU University Setup"
    var
        UnivSetup: Record "CHU University Setup";
    begin
        if not UnivSetup.Get() then begin
            UnivSetup.Init();
            SeedDefaultSeries(UnivSetup);
            SeedDefaultCashReceiptJournal(UnivSetup);
            UnivSetup.Insert(); // "Primary Key" is the empty Code[10]; Init trigger handles defaults
        end else begin
            // Repair setup rows created by an older extension version or before
            // the default-series action was run. Existing configured values are
            // preserved because SeedDefaultSeries only fills blanks.
            SeedDefaultSeries(UnivSetup);
            SeedDefaultCashReceiptJournal(UnivSetup);
            UnivSetup.Modify();
        end;
        exit(UnivSetup);
    end;

    /// <summary>
    /// Bootstrap without returning; used by the Setup card OnOpenPage so a
    /// fresh company opens into an editable, pre-defaulted card.
    /// </summary>
    procedure EnsureSetupRecord()
    var
        UnivSetup: Record "CHU University Setup";
    begin
        if not UnivSetup.Get() then begin
            UnivSetup.Init();
            SeedDefaultSeries(UnivSetup);
            SeedDefaultCashReceiptJournal(UnivSetup);
            UnivSetup.Insert();
        end else begin
            // Existing singleton rows must receive the same repair as newly
            // materialized rows; otherwise application creation can still see a
            // blank Application No. Series after an upgrade.
            SeedDefaultSeries(UnivSetup);
            SeedDefaultCashReceiptJournal(UnivSetup);
            UnivSetup.Modify();
        end;
    end;

    /// <summary>
    /// One-click repair for a company whose setup row already exists with blank
    /// series (the row created by an earlier version, or by an administrator who
    /// opened the card before creating the series). Creates the missing series
    /// and writes them into the blank fields, then saves. Existing values are
    /// kept. Called from the Setup card action.
    /// </summary>
    procedure ApplyDefaultNumberSeries()
    var
        UnivSetup: Record "CHU University Setup";
    begin
        UnivSetup := GetSetup();
        SeedDefaultSeries(UnivSetup);
        SeedDefaultCashReceiptJournal(UnivSetup);
        UnivSetup.Modify();
    end;

    /// <summary>
    /// Seeds the three series this extension numbers its documents with. Only
    /// blanks are filled, and a series that already exists is left untouched
    /// apart from getting a first line when it has none.
    /// </summary>
    local procedure SeedDefaultSeries(var UnivSetup: Record "CHU University Setup")
    begin
        if UnivSetup."Application No. Series" = '' then
            UnivSetup."Application No. Series" :=
                EnsureSeries('CHUAPP', 'Student applications', 'APP00001', 'APP99999');
        if UnivSetup."Admission No. Series" = '' then
            UnivSetup."Admission No. Series" :=
                EnsureSeries('CHUADM', 'Student admissions', 'ADM00001', 'ADM99999');
        if UnivSetup."Registration No. Series" = '' then
            UnivSetup."Registration No. Series" :=
                EnsureSeries('CHUREG', 'Semester registrations', 'REG00001', 'REG99999');
    end;

    /// <summary>
    /// Selects an existing Cash Receipts journal template and batch for the
    /// singleton setup. This removes the fragile blank-template failure on a
    /// fresh company while preserving any administrator selection. If a
    /// company has no cash-receipt template yet, create an extension-owned
    /// one and a default batch so application-fee posting can start.
    /// </summary>
    local procedure SeedDefaultCashReceiptJournal(var UnivSetup: Record "CHU University Setup")
    var
        JournalTemplate: Record "Gen. Journal Template";
        JournalBatch: Record "Gen. Journal Batch";
    begin
        if UnivSetup."Cash Receipt Journal Template" = '' then begin
            JournalTemplate.SetRange(Type, JournalTemplate.Type::"Cash Receipts");
            if JournalTemplate.FindFirst() then
                UnivSetup."Cash Receipt Journal Template" := JournalTemplate.Name
            else begin
                JournalTemplate.Init();
                JournalTemplate.Name := 'CHURECEIPT';
                JournalTemplate.Type := JournalTemplate.Type::"Cash Receipts";
                JournalTemplate.Description := 'Chuka application fee receipts';
                JournalTemplate.Insert(true);
                UnivSetup."Cash Receipt Journal Template" := JournalTemplate.Name;
            end;
        end;

        if UnivSetup."Cash Receipt Journal Batch" = '' then begin
            JournalBatch.SetRange("Journal Template Name", UnivSetup."Cash Receipt Journal Template");
            if JournalBatch.FindFirst() then
                UnivSetup."Cash Receipt Journal Batch" := JournalBatch.Name
            else begin
                JournalBatch.Init();
                JournalBatch."Journal Template Name" := UnivSetup."Cash Receipt Journal Template";
                JournalBatch.Name := 'CHUDEFAULT';
                JournalBatch.Description := 'Chuka application fee receipts';
                JournalBatch.Insert(true);
                UnivSetup."Cash Receipt Journal Batch" := JournalBatch.Name;
            end;
        end;
    end;

    /// <summary>
    /// Creates the series with a first line when it is missing and returns its
    /// code, so the caller can assign it to a setup field either way.
    /// </summary>
    local procedure EnsureSeries(SeriesCode: Code[20]; Description: Text[100]; StartingNo: Code[20]; EndingNo: Code[20]): Code[20]
    var
        Series: Record "No. Series";
        SeriesLine: Record "No. Series Line";
    begin
        if not Series.Get(SeriesCode) then begin
            Series.Init();
            Series.Code := SeriesCode;
            Series.Description := Description;
            Series.Insert(true);
        end;

        SeriesLine.SetRange("Series Code", SeriesCode);
        if not SeriesLine.FindFirst() then begin
            SeriesLine.Init();
            SeriesLine."Series Code" := SeriesCode;
            SeriesLine."Line No." := 10000;
            SeriesLine."Starting No." := StartingNo;
            SeriesLine."Ending No." := EndingNo;
            SeriesLine."Increment-by No." := 1;
            SeriesLine.Insert(true);
        end;

        exit(SeriesCode);
    end;

    /// <summary>
    /// Gate for Draft application creation and submission: the application
    /// number series is the only setup this phase consumes. Posting groups and
    /// the admission series belong to admission, and asking for them here made
    /// a public application fail on configuration the applicant cannot act on.
    /// </summary>
    procedure CheckApplicationSetup()
    begin
        FailOnMissing(CollectMissing(true, false, false));
    end;

    /// <summary>
    /// Gate for admission: the admission series plus the customer posting
    /// groups the student's Customer is created with.
    /// </summary>
    procedure CheckAdmissionSetup()
    begin
        FailOnMissing(CollectMissing(false, true, false));
    end;

    /// <summary>
    /// Series for semester registrations (Module 7); validated by the setup
    /// gate so a missing series blocks every dependent operation early.
    /// </summary>
    procedure CheckRegistrationSetup()
    begin
        FailOnMissing(CollectMissing(false, false, true));
    end;

    /// <summary>
    /// Gate for application-fee posting. The journal template and batch are
    /// bootstrapped automatically; bank and G/L accounts remain explicit
    /// company configuration and are reported together when missing.
    /// </summary>
    procedure CheckCashReceiptSetup()
    var
        UnivSetup: Record "CHU University Setup";
        Missing: Text;
    begin
        UnivSetup := GetSetup();
        AssertFilled(Missing, UnivSetup."Cash Receipt Journal Template", 'Cash Receipt Journal Template');
        AssertFilled(Missing, UnivSetup."Cash Receipt Journal Batch", 'Cash Receipt Journal Batch');
        AssertFilled(Missing, UnivSetup."Application Fee Bank Account", 'Application Fee Bank Account');
        AssertFilled(Missing, UnivSetup."Application Fee Account", 'Application Fee Account');
        FailOnMissing(Missing);
    end;

    procedure GetRegistrationNoSeries(): Code[20]
    var
        UnivSetup: Record "CHU University Setup";
    begin
        CheckRegistrationSetup();
        UnivSetup := GetSetup();
        exit(UnivSetup."Registration No. Series");
    end;

    /// <summary>
    /// Full gate: everything a flow that creates applications, admissions AND
    /// registrations needs. Kept for callers that own the whole lifecycle.
    /// The upfront percentage is deliberately not required: 0 is a legitimate
    /// policy (no deposit before unit registration).
    /// </summary>
    procedure CheckRequiredSetupFields()
    begin
        FailOnMissing(CollectMissing(true, true, true));
    end;

    /// <summary>
    /// Captions of every field this phase needs that is still blank, in the
    /// order they appear on the setup card. Empty means the phase is ready.
    /// </summary>
    local procedure CollectMissing(NeedApplication: Boolean; NeedAdmission: Boolean; NeedRegistration: Boolean): Text
    var
        UnivSetup: Record "CHU University Setup";
        Missing: Text;
    begin
        UnivSetup := GetSetup();

        if NeedApplication then
            AssertFilled(Missing, UnivSetup."Application No. Series", 'Application No. Series');

        if NeedAdmission then begin
            AssertFilled(Missing, UnivSetup."Admission No. Series", 'Admission No. Series');
            AssertFilled(Missing, UnivSetup."Default Customer Posting Group", 'Default Customer Posting Group');
            AssertFilled(Missing, UnivSetup."Default Gen. Bus. Posting Grp.", 'Default Gen. Business Posting Group');
            AssertFilled(Missing, UnivSetup."Default VAT Bus. Posting Group", 'Default VAT Business Posting Group');
        end;

        if NeedRegistration then
            AssertFilled(Missing, UnivSetup."Registration No. Series", 'Registration No. Series');

        exit(Missing);
    end;

    local procedure AssertFilled(var Missing: Text; Value: Text; Caption: Text)
    begin
        if Value <> '' then
            exit;
        if Missing <> '' then
            Missing += ', ';
        Missing += Caption;
    end;

    /// <summary>
    /// One abort listing every missing field, instead of TestField stopping at
    /// the first one with "must have a value in University Setup: Primary Key="
    /// - a message that names neither the missing decision nor the fix.
    /// </summary>
    local procedure FailOnMissing(Missing: Text)
    begin
        if Missing = '' then
            exit;
        Error(SetupIncompleteErr, Missing);
    end;

    /// <summary>
    /// Convenience accessor for the two series any number-generating flow
    /// needs; keeps series-field names from leaking across modules.
    /// </summary>
    procedure GetNoSeriesCode(ForAdmission: Boolean): Code[20]
    var
        UnivSetup: Record "CHU University Setup";
    begin
        if ForAdmission then
            CheckAdmissionSetup()
        else
            CheckApplicationSetup();
        UnivSetup := GetSetup();
        if ForAdmission then
            exit(UnivSetup."Admission No. Series");
        exit(UnivSetup."Application No. Series");
    end;

    var
        // The prefix is also matched by the Node API (BC_SETUP_INCOMPLETE), so
        // it is a contract: keep it stable when editing the text.
        SetupIncompleteErr: Label 'University Setup is incomplete: %1. An administrator must fill in these fields on the University Setup page before this can continue; the Number Series action on that page creates any series that does not exist yet.', Comment = 'The missing field captions are passed as %1. The Node API keys its 503 BC_SETUP_INCOMPLETE response on the "University Setup is incomplete:" prefix.';
}
