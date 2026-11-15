# Architecture — Chuka University Admissions & Registration (AL extension)

Extension identity: publisher `ChukaUniversity`, app id `3b7703dc-cfbb-4f37-a09b-1f1392e023e2`, IDs **50100–50199** (the range this on-prem environment permits), target BC260 on-prem (Base App 26.18.55014.0, confirmed against `.alpackages` symbols). Status: **Modules 1–11 implemented** (test framework remains a documented prerequisite).

Design layers (in dependency order):

```
Common (enums, shared validation)           <- depended on by everything below
Setup (University Setup + number series)    <- depends on: Common
Academic master data                        <- depends on: Common
Admissions / Students                       <- depends on: Setup, Academic
Charges / Registration / Finance            <- depends on: Admissions, Academic, Setup
Documents (reports) / Security / API        <- depends on: all above
```

New to the project? Start with [`onboarding.md`](onboarding.md) — the
application-to-registration lifecycle, stage by stage, with the objects involved.
Per-object reference — every codeunit and the rules it enforces — is in
[`codeunits.md`](codeunits.md).

## Numbering convention

Number generation goes through the standard `No. Series` codeunit (`GetNextNo(SeriesCode, WorkDate(), true)`) driven by series codes configured in University Setup: applications (50150 OnInsert), admissions (50165 OnInsert + Admissions Management), registrations (50195 OnInsert), invoices/credit memos (Registration Management billing, series from standard Sales & Receivables Setup). **If the compiler rejects the exact `No. Series` signature**, adjust the call per IntelliSense and update this doc — it is the one Base App API flagged as verify-on-compile.

## Module 1 — University Setup

| ID | Object | Responsibility |
|---|---|---|
| 50110 | table `CHU University Setup` | Singleton: app/admission/registration No. Series, default Customer posting groups, upfront payment % (default 50), fee + fee account, VC signatory block. |
| 50111 | page `CHU University Setup` | Administration card, lazy bootstrap, insert/delete locked. |
| 50112 | codeunit `CHUKA Setup Management` | `GetSetup`, `EnsureSetupRecord`, the per-phase gates `CheckApplicationSetup` / `CheckAdmissionSetup` / `CheckRegistrationSetup` (plus the full `CheckRequiredSetupFields`), series accessors incl. `GetRegistrationNoSeries`, and the `CHUAPP`/`CHUADM`/`CHUREG` seeding that makes a fresh company usable. |

**Setup gates are per phase.** Application creation and submission need only the application series; admission needs the admission series plus the three customer posting groups; registration needs the registration series. A single all-or-nothing gate once made a blank posting group block public application intake — configuration the applicant cannot act on. Each gate aborts once, naming every field that is still blank (`University Setup is incomplete: …`); the Node API maps that prefix to 503 `BC_SETUP_INCOMPLETE`, so an unconfigured company is never reported as the caller's validation error. The upfront percentage is deliberately not required: 0 is a valid "no deposit" policy.

## Module 2 — Academic master data

Tables 50130 (Programme, incl. `Upfront Payment %` override), 50133 (Academic Year), 50136 (Semester, child→parent year link, YearKey), 50139 (Unit), 50142 (Programme Unit allocation: composite PK, stage validation, Mandatory, Unit Name FlowField). The cross-table allocation check `UnitInProgrammeExists` lives on codeunit 50145 `CHUKA Registration Management`, which is its only consumer. Cards/lists/part 50131–50144. Delete guards live in the referenced masters' OnDelete; the same pattern is what Modules 3/7 rely on.

## Shared enums

50101 Application Status, 50102 Admission Status, 50103 Registration Status, 50104 Charge Account Type, 50105 Qualification Level (ordinal), 50106 Gender, 50107 Application Fee Status.

## Module 3/4 — Applications and sequential approval

| ID | Object | Responsibility |
|---|---|---|
| 50150 | table `CHU Application` | Full applicant record; OnInsert numbers from setup series; audit fields read-only on pages; OnDelete allows Draft/Rejected only. |
| 50151/50152 | pages | Card (actions: Submit, HOD Approve/Reject, Dean Approve/Reject) + read-back list. |
| 50153 | codeunit `CHUKA Admissions Management` | The whole application lifecycle: `CreateFromJson` intake, `SubmitApplication` + `ValidateSubmission` (identity fields, programme not blocked, fee paid/waived, duplicate application per ID/passport per year), `ConfirmApplicationPayment`, `ApproveAsHOD`/`RejectAsHOD` (status=Submitted), `ApproveAsDean`/`RejectAsDean` (status=HOD Approved; approval triggers admission in the same transaction), `AdmitApplication`/`CreateApplicantCustomer` and the admission-letter procedures. |

Order enforcement is a status check inside the codeunit, valid regardless of the caller (card, API, test).

## Module 5 — Admission and Customer creation

`Customer` + `CHU Customer Extension` (50199: admission no. = Customer No.), pages 50166/50167 are Customer-backed student views; admission lives in codeunit 50153 `CHUKA Admissions Management`: eligibility (Approved status, fee, duplicate-by-application and duplicate-by-national-ID), creates one standard Customer with university fields and posting groups from setup in one transaction. The former `CHU Student` table (50165) is retained as obsolete migration residue and is not populated.

## Module 6 — Charges

`CHU Charge` 50180 (conditional TableRelation Account No. by Account Type; scope fields use blank=any; VAT comes from `VAT Prod. Posting Group` + standard VAT Posting Setup; OnInsert/Modify require the account), pages 50181/50182.

## Module 7 — Registration

| ID | Object | Responsibility |
|---|---|---|
| 50195 | table `CHU Student Registration` | Header; one per student+semester (creation-time check); FlowFields for student context. |
| 50196 | table `CHU Registered Unit` | Line; **OnInsert routes through Registration Management** so manual/API lines cannot bypass validation. |
| 50197–50199, 50146 | pages | Card + list + ListPart + cross-registration list. |
| 50145 | codeunit `CHUKA Registration Management` | Registration and billing for a student: `UnitInProgrammeExists`, `CreateSemesterRegistration` (student/customer/programme/semester gates, duplicate check), `RegisterUnit`, `CommitRegistration` (lines+header → Registered with fresh threshold check), `CancelRegistration`, `ValidateUnitForRegistration` (shared validator: unit exists/blocked, allocation at stage, duplicate within and across same student+semester, threshold NOW), plus the billing procedures in Module 8. |

## Module 8 — Billing and finance

`CHU Invoice Link` (50147) + list 50149. Billing lives on codeunit 50145 `CHUKA Registration Management` - the same object that enforces the payment gate, so "what is owed" and "may this student register" can never drift apart:
- `GenerateStudentInvoice`: eligibility scan first (fails before creating a header), then ONE standard Sales Invoice with lines per unbilled mandatory charge (G/L or Item), then link rows.
- `CreateCreditMemo`: only for POSTED invoices, then marks the link credited.
- `CalcQualifyingPaymentPercent`: documented formula `Round((Sum(linked Amount) - Sum(Cust. Ledger Remaining Amt.)) / Sum(linked Amount) * 100, 0.01)` clamped 0..100; unposted invoices count as due, Remaining automatically accounts for payments AND applied credit memos.
- `EffectiveThresholdPercent`: programme override > 0 wins, else setup default.

## Module 9 — Reports

50156 Admission Letter (single record + VC signatory from setup), 50157 Admission List, 50158 Semester Registration List, 50159 Unit Registration List, 50160 Student Billing Summary. Dates/enums are pre-formatted to text in the report code so layouts never depend on regional settings. Layouts are minimal handwritten RDLC at `src/Documents/Layouts/*.rdl` — verify against compile (see testing guide).

## Module 10 — Security

`CHU Master Data Read` (50175) shared read-only set included by all roles; working roles 50169 ADM OFFICER (submit only), 50170 HOD, 50171 DEAN, 50172 REGISTRAR, 50173 FINANCE; 50174 ADMIN keeps setup and master data RIMD. Defense in depth: table triggers (deletion guards, account checks), read-only workflow/audit fields on pages, status-gated procedures on the business codeunits, and API pages with Insert/Delete/Modify disabled for business records.

## Module 11 — API

Ten API pages (50183–50192) under publisher `chukauniversity`, group `admissions`, version `v1.0` (catalog in `api-catalog.md`); codeunit 50153 `CHUKA Admissions Management` is also the published action surface: its `[ServiceEnabled]` OData actions either are the rule-owning procedures or delegate to 50145 — no logic in the API layer, unrestricted writes excluded. Portal-account actions (`CreatePortalUser`, `UpdatePortalUser`, `SetPasswordCredential`, `BumpTokenVersion`, `GetPasswordHash`, `TouchLastLogin`) are on the same codeunit, so the integration registers it under both service names it uses (`admissionActions`, `portalUsers`).

## Tests

Self-contained smoke suite: codeunit 50108 `CHUKA Smoke Tests` (run from page 50109) covers submission validation, out-of-order Dean approval failure, duplicate admission, duplicate unit registration, and threshold blocking for an unpaid semester; `TryFunction`-based, cleans up all TST data. Microsoft Test Framework remains a prerequisite for the full test-codeunit layer (testing guide).
