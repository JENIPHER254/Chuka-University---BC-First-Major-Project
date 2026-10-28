
/// <summary>
/// Module 1. All access to University Setup funnels through this codeunit so
/// the singleton bootstrap exists in exactly one place, and the mandatory
/// gate (CheckRequiredSetupFields) can be reused by every later module -
/// application creation, admission, registration, billing - instead of each
/// re-implementing its own validation (the duplication the master rules forbid).
/// </summary>
codeunit 50112 "CHU Setup Management"
{
    Access = Public;

    /// <summary>
    /// Returns a set of the setup record, lazy-inserting a default row on
    /// first use (standard BC setup pattern: Init fills defaults like the
    /// 50% upfront threshold, then Insert materializes the singleton).
    /// </summary>
    procedure GetSetup(): Record "CHU University Setup"
    var
        UnivSetup: Record "CHU University Setup";
    begin
        if not UnivSetup.Get() then begin
            UnivSetup.Init();
            UnivSetup.Insert(); // "Primary Key" is the empty Code[10]; Init trigger handles defaults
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
            UnivSetup.Insert();
        end;
    end;

    /// <summary>
    /// Gate for dependent operations. Every phase that creates applications,
    /// admissions or invoices calls this first so configuration defects fail
    /// fast and early, at the boundary, instead of deep inside business logic.
    /// TestField aborts with a field-aware error the user can act on.
    /// </summary>
    /// <summary>
    /// Series for semester registrations (Module 7); validated by the setup
    /// gate so a missing series blocks every dependent operation early.
    /// </summary>
    procedure GetRegistrationNoSeries(): Code[20]
    var
        UnivSetup: Record "CHU University Setup";
    begin
        UnivSetup := GetSetup();
        UnivSetup.TestField("Registration No. Series");
        exit(UnivSetup."Registration No. Series");
    end;

    procedure CheckRequiredSetupFields()
    var
        UnivSetup: Record "CHU University Setup";
    begin
        UnivSetup := GetSetup();
        UnivSetup.TestField("Application No. Series");
        UnivSetup.TestField("Admission No. Series");
        UnivSetup.TestField("Default Customer Posting Group");
        UnivSetup.TestField("Default Gen. Bus. Posting Grp.");
        UnivSetup.TestField("Default VAT Bus. Posting Group");
        UnivSetup.TestField("Default Upfront Payment %");
    end;

    /// <summary>
    /// Convenience accessor for the two series any number-generating flow
    /// needs; keeps series-field names from leaking across modules.
    /// </summary>
    procedure GetNoSeriesCode(ForAdmission: Boolean): Code[20]
    var
        UnivSetup: Record "CHU University Setup";
    begin
        UnivSetup := GetSetup();
        if ForAdmission then
            UnivSetup.TestField("Admission No. Series")
        else
            UnivSetup.TestField("Application No. Series");
        if ForAdmission then
            exit(UnivSetup."Admission No. Series");
        exit(UnivSetup."Application No. Series");
    end;
}
