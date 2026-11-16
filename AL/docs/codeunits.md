# Codeunits

The extension contains **four codeunits**: three business-process codeunits and one
test-only codeunit. There is no separate API codeunit — the admissions codeunit is
also the published OData action surface.

## All codeunits

| ID | Name | File | Access | Owns |
| --- | --- | --- | --- | --- |
| 50120 | `CHUKA Setup Management` | `AL/src/Setup/Codeunits/CHUKASetupManagement.al` | Public | The University Setup record, number-series bootstrapping, phase setup gates |
| 50122 | `CHUKA Admissions Management` | `AL/src/Admissions/Codeunits/CHUKAAdmissionsManagement.al` | Public | Application intake → submission → fee → HOD/Dean → admission → letters, the `[ServiceEnabled]` OData actions, and portal accounts |
| 50121 | `CHUKA Registration Management` | `AL/src/Registration/Codeunits/CHUKARegistrationManagement.al` | Public | Academic unit check, payment policy, unit registration, billing, credit memos |
| 50123 | `CHUKA Smoke Tests` | `AL/src/Tests/Codeunits/CHUKASmokeTests.al` | Internal | Self-contained smoke tests (never deploy for production use) |

Registration in permission sets: 50120, 50122 and 50121 are granted where the phase
is used; 50123 is never granted. Only 50122 is published as a web service, and it is
registered under **two** service names because the Node layer uses two URL families:
`admissionActions` (business actions) and `portalUsers` (portal account actions).

---

## 50120 `CHUKA Setup Management`

Owns the extension's single setup record (`CHU University Setup`) and every
"is this company configured?" decision. Nothing else reads the setup table
directly, so a new required field is added in exactly one place.

| Region / group | Procedures | What they do |
| --- | --- | --- |
| Setup record | `GetSetup()`, `EnsureSetupRecord()`, `ApplyDefaultNumberSeries()` | `GetSetup` lazily inserts the singleton on first use and seeds blank fields only — administrator values are never overwritten. `EnsureSetupRecord` materialises the row without seeding. `ApplyDefaultNumberSeries` is the page action that (re)applies the CHUAPP / CHUADM / CHUREG series. |
| Seeding (local) | `SeedDefaultSeries`, `SeedDefaultCashReceiptJournal`, `EnsureSeries` | Create the number series, and the cash-receipt journal template/batch, when they are missing. Idempotent: existing series are reused, never renumbered. |
| Setup gates | `CheckApplicationSetup`, `CheckAdmissionSetup`, `CheckRegistrationSetup`, `CheckCashReceiptSetup`, `CheckRequiredSetupFields` | Phase-specific gates. Application needs only the application series; admission needs the admission series plus the three customer posting groups; registration needs the registration series; cash receipt needs journal template/batch plus bank and G/L accounts. Each reports **all** missing fields in one message. |
| Series accessors | `GetNoSeriesCode(ForAdmission)`, `GetRegistrationNoSeries()` | Keep series field names out of the business codeunits, and run the matching gate first. |
| Helpers (local) | `CollectMissing`, `AssertFilled`, `FailOnMissing` | Build the missing-caption list and raise the single setup error. |

**Contract to preserve:** the error text starts with `University Setup is incomplete:`
because the Node API keys its `503 BC_SETUP_INCOMPLETE` response on that prefix.

---

## 50122 `CHUKA Admissions Management`

The complete application lifecycle **and** the integration surface. Previously six
codeunits (50153, 50154, 50155, 50168, 50194, 50161).

### Intake

| Procedure | What it does |
| --- | --- |
| `CreateFromJson(PayloadJson): Code[20]` | Creates a Draft application from a JSON payload and returns the generated number. Maps names, date of birth, gender (validated against the enum), National ID / passport, contact details, programme and academic year. |

Deliberate limits: `Status` and `Application Fee Status` are **never** taken from
the caller (a caller must not be able to declare itself approved or paid), and
submission rules are not duplicated here — this procedure only guarantees a
structurally sound Draft. Invalid input throws, so the caller's transaction rolls
back and no half-created record survives.

Local JSON helpers: `RequireText`, `OptionalText`, `TryGetText`, `OptionalIsoDate`,
`OptionalBoolean`, `TryGetBoolean`.

### Submission and application fee

| Procedure | What it does |
| --- | --- |
| `SubmitApplication(ApplicationNo)` `[ServiceEnabled]` | Gets the record by number (never a half-copied `Rec`), validates it, sets `Status = Submitted`. |
| `ValidateSubmission(var Application)` | The submission gate: names filled, at least one of National ID / Passport, programme and academic year filled, status still Draft, programme not blocked, fee **paid or waived**, and one active (non-rejected) application per identifier per academic year. |
| `ConfirmApplicationPayment(ApplicationNo, PaymentCode, PaymentDate, PaymentAmount)` `[ServiceEnabled]` | Records the fee payment on a Draft application (refuses an already-paid fee) and posts a balancing cash-receipt journal line through the standard `Gen. Journal Line` table. |
| `CreateCashReceiptJournalLine` (local) | Builds that journal line: template/batch from setup, payment document no., bank account, amount, and the balancing G/L account; refuses a duplicate line for the same application. |
| `CheckDuplicate` (local) | Shared duplicate check, called once for National ID and once for Passport. Blank identifiers exit early; rejected applications are excluded. |

### HOD and Dean decisions

| Procedure | What it does |
| --- | --- |
| `ApproveAsHOD(ApplicationNo, Comments)` `[ServiceEnabled]` | Requires `Status = Submitted`, then `HOD Approved`. Records approver and timestamp. |
| `RejectAsHOD(ApplicationNo, Reason)` `[ServiceEnabled]` | Requires `Status = Submitted`, then `Rejected` with the reason. |
| `ApproveAsDean(ApplicationNo, Comments)` `[ServiceEnabled]` | Requires `Status = HOD Approved`, sets `Approved`, then admits the applicant in the **same transaction** — an admission failure rolls the approval back. |
| `RejectAsDean(ApplicationNo, Reason)` `[ServiceEnabled]` | Requires `Status = HOD Approved`, then `Rejected`. |
| `RejectApplication` (local) | The shared rejection body used by both reject procedures (only the allowed source status differs). |

Order is enforced by status checks inside the codeunit, so it holds for the card,
the API and tests alike. (Object-level HOD/Dean permission isolation no longer
exists: both roles execute this one codeunit. See "Security notes" below.)

### Admission

| Procedure | What it does |
| --- | --- |
| `AdmitApplication(ApplicationNo)` | Converts an Approved application into the standard Customer record in one transaction: `CheckAdmissionEligibility` then `EnsureAdmittedCustomer`. |
| `CreateApplicantCustomer(ApplicationNo): Code[20]` | Creates the Customer for a **Draft** applicant with `Admission Status = Not Admitted` (used by the public application endpoint so the applicant can be tracked early). Returns the existing customer if there is one. |
| `CustomerNoForApplication(ApplicationNo): Code[20]` `[ServiceEnabled]` | Lookup that errors when no customer exists. |
| `CheckAdmissionEligibility` (local) | Status must be Approved, fee paid/waived, admission setup complete; refuses a linked customer whose National ID differs, and refuses a National ID already used by another customer. |
| `EnsureAdmittedCustomer` (local) | Reuses the applicant customer (sets admission date + `Pending Admission`) or creates it with that status. |
| `CheckCustomerNationalId` (local) | Duplicate-by-national-ID guard across all customers. |
| `CreateStudentAndCustomer` (local) | The single Customer insert: number from the admission series, full name, posting groups from setup, and the university fields (names, DOB, gender, National ID, programme, academic year, application no., admission date/status). Customer is the student master; no separate student table. |

### Admission letters

| Procedure | What it does |
| --- | --- |
| `AdmitStudent(ApplicationNo)` | Registrar action: issues the letter, then runs report `CHU Admission Letter` for that customer. |
| `IssueAdmissionLetter(ApplicationNo)` `[ServiceEnabled]` | Requires an Approved application and an admitted customer; sets the issued flag/user/date and moves the customer to `Admitted`. Refuses a second issue. |
| `SignAdmissionLetter(ApplicationNo)` `[ServiceEnabled]` | Vice-Chancellor step: requires the letter to be issued first, sets the signed flag/user/date and moves the customer to `Letter Signed`. |

### Integration surface

Every action below is `[ServiceEnabled]`, so publishing 50122 as a Code Unit web
service exposes exactly these (the business procedures are not exposed separately).
Actions either are the rule-owning procedure itself or a one-line delegate — no
logic lives in the action layer.

| Action | Delegates to |
| --- | --- |
| `CreateApplication(PayloadJson): Code[20]` | `CreateFromJson` (Draft only) |
| `CreatePublicApplication(PayloadJson): Text` | `CreateFromJson` + `CreateApplicantCustomer`; returns JSON `{ applicationNo, customerNo }` |
| `SubmitApplication`, `ConfirmApplicationPayment`, `IssueAdmissionLetter`, `SignAdmissionLetter`, `ApproveAsHOD`, `RejectAsHOD`, `ApproveAsDean`, `RejectAsDean`, `CustomerNoForApplication` | the procedure itself |
| `StudentNoForApplication(ApplicationNo): Code[20]` | read-style lookup after Dean approval; empty when not admitted |
| `CreateSemesterRegistration`, `RegisterUnit`, `CommitRegistration` | 50121 |
| `GenerateStudentInvoice`, `CreateCreditMemo` | 50121 |

### Portal accounts

| Procedure | What it does |
| --- | --- |
| `CreatePortalUser(PayloadJson): Text` | Creates an account (`email`, `name`, `role`, optional `department`, `faculty`, `phoneNo`, `customerNo`, `active`) and returns its GUID. **No password is accepted**: the hash stays empty until `SetPasswordCredential`, so an account can never be born with a known default password. Email is normalised and must be unique. |
| `UpdatePortalUser(CurrentEmail, PayloadJson)` | Applies a complete profile payload (omitted field = cleared, by design). Raises `Token Version` when role or active status changes, so a demoted/disabled user cannot keep acting on an old token. |
| `SetPasswordCredential(Email, PasswordHash)` | Stores the Node-generated scrypt hash only (refuses anything else), stamps `Password Changed At` and raises `Token Version`, ending all sessions. |
| `BumpTokenVersion(Email): Integer` | Logout/revocation; returns the new version, or -1 for an unknown account. |
| `GetPasswordHash(Email): Text` | The only read of credential material; '' when the account does not exist. |
| `TouchLastLogin(Email)` | Best-effort `Last Login At` stamp. |
| Local helpers | `GetPortalUserByEmail`, `NormalizeEmail`, `UniquePortalEmail`, `ResolveRole`, `IsScryptHash` |

AL never hashes or verifies passwords: BC 26.18's Cryptography Management has only
SHA-family/keyed hashes, so the Node API performs the KDF and BC stores the opaque
string.

---

## 50121 `CHUKA Registration Management`

Registration **and** the money that gates it, in one object — "what is owed" and
"may this student register" can never drift apart. Previously three codeunits
(50145, 50148, 50120).

### Academic checks

| Procedure | What it does |
| --- | --- |
| `UnitInProgrammeExists(ProgrammeCode, UnitCode): Boolean` | True when the unit is allocated to the programme at any stage. Used by programme-unit allocation validation. |

### Payment policy

| Procedure | What it does |
| --- | --- |
| `CalcQualifyingPaymentPercent(StudentNo, SemesterCode): Decimal` | The qualifying-payment percentage for a student+semester, from the invoice links and the linked posted invoices' remaining amounts. No billing yet → 100 (not a failure); unposted invoices count as unpaid. |
| `CalcPercent` (local) | `Round((Due - Unpaid) / Due * 100, 0.01)`, clamped to 0..100. |
| `EffectiveThresholdPercent(ProgrammeCode): Decimal` | Programme `Upfront Payment %` when > 0, otherwise the setup default. |

Formula (also documented in `data-model.md`):

```
Due         = SUM(CHU Invoice Link.Amount) for student+semester
Unpaid      = SUM(Cust. Ledger Entry."Remaining Amt. (LCY)") for the linked invoices
Qualifying% = Round((Due - Unpaid)/Due * 100, 0.01), clamped to 0..100 (Due = 0 → 100)
```

### Registration

| Procedure | What it does |
| --- | --- |
| `CreateSemesterRegistration(StudentNo, SemesterCode): Code[20]` | Opens a registration header. Gates: customer is an admitted student, not blocked, programme not blocked, semester end date not passed, and no existing registration for that student+semester. The number comes from the setup series on insert. |
| `ValidateUnitForRegistration(var Registration, UnitCode, Stage)` | Shared validator, run from the line table's `OnInsert` (so no UI or API path can bypass it) and from explicit calls: unit exists and is not blocked, registration is Open, allocation exists at that stage, no duplicate in this registration, no duplicate across the student's other registrations for the semester, and the payment threshold is met **now**. |
| `RegisterUnit(RegistrationNo, UnitCode, Stage)` | Adds a line (next line no. in 10000 steps); validation happens in the table trigger. |
| `CommitRegistration(RegistrationNo)` | Requires Open status and at least one line, re-evaluates the threshold (money can move while the page is open), then flips lines and header to Registered and stamps user/timestamp. |
| `CancelRegistration(RegistrationNo)` | Only Open registrations; deletes the lines and sets Cancelled. Committed registrations are an audit trail and cannot be cancelled here. |

### Billing

| Procedure | What it does |
| --- | --- |
| `GenerateStudentInvoice(StudentNo, SemesterCode): Code[20]` | One standard Sales Invoice for the student's unbilled mandatory charges for the semester (programme-specific plus global, stage 0). Eligibility is checked **before** the header is created, so a failure never leaves an empty invoice. Each billed charge gets an invoice-link row (the duplicate-billing guard). |
| `CheckEligibleChargesExist` (local) | "Is there anything to bill?" — amount > 0 and not already linked to a non-credited invoice. |
| `ChargeAlreadyLinked` (local) | Duplicate-billing check: charge + student + semester with `Credited = false`. |
| `CreateInvoiceLine` (local) | G/L-account or item line with description, quantity 1, unit price and optional VAT product posting group. |
| `InsertInvoiceLink` (local) | Writes the link row (student, charge, semester, invoice no., amount, invoice date) that the payment formula reads. |

### Credit memos

| Procedure | What it does |
| --- | --- |
| `CreateCreditMemo(StudentNo, SemesterCode, ChargeCode): Code[20]` | Credits one billed charge: requires an uncredited link and a **posted** invoice, creates a standard Sales Credit Memo, then marks the link credited with the credit-memo number. |
| `CreateCreditMemoLine` (local) | Single negative line mirroring the charge (`(Credit)` suffix). |

Consumers: registration page, invoice-link list, the 50122 actions, smoke tests,
`CHU Programme Unit` validation (`UnitInProgrammeExists`).

---

## 50123 `CHUKA Smoke Tests`

`Access = Internal`, never registered in a permission set. Self-contained (compiles
against the Base App alone — the Microsoft test framework symbols are not in
`.alpackages`), run from page **CHU Smoke Test Runner** via `RunAll()`.

| Procedure | Covers |
| --- | --- |
| `RunAll()` | Bootstraps setup, runs every test, cleans up, reports success. |
| `TestApprovalOrderAndAdmission()` | Submission validation, Dean cannot approve before HOD, full approval admits the student. |
| `TestDuplicateAdmissionBlocked()` | A second admission for the same application fails. |
| `TestDuplicateUnitRegistrationBlocked()` | The same unit cannot be registered twice. |
| `TestThresholdBlocksUnpaidRegistration()` | An unpaid semester blocks unit registration; the ledger entry is inserted and removed around the test. |
| `TestStagesAndDataGuards()` | Allocation stage validation and programme delete/stage-reduction guards. |
| `TestAPIErrorPaths()` | API actions fail cleanly on unknown application/registration/unit. |
| `BootstrapSetup()` / `Cleanup()` | Create and remove the TST-prefixed test data and number series. |
| Helpers | `TryFailedDeanApprove`, `TryFailedAdmission`, `TryFailedRegisterUnit`, `TryFailedInsertAllocation`, `TryFailedReduceStages`, `TryFailedDeleteProgramme`, `TryFailedAPISubmitUnknown`, `TryFailedAPIRegisterUnitUnknown`, `EnsureNoSeries`, `DeleteNoSeries`, `InsertTestLedgerEntry`, `DeleteTestLedgerEntry`, `FailIf`, `Fail`. |

Not covered (manual, needs posting and real users): the positive threshold path
with payments, permission enforcement per user, and HTTP-level API responses.

---

## Security notes

- **Setup data** is readable through `CHUKA Setup Management` only; the table is not
  exposed writable through the API.
- **Portal credential material** is reachable only through `GetPasswordHash` on
  50122, granted solely to permission set 50162 `CHU Portal API`, which is assigned
  only to the non-interactive API service account.
- **Published surface:** publishing 50122 exposes only `[ServiceEnabled]`
  procedures; the business procedures they call stay internal to the action layer.
- **Role separation:** HOD and Dean share codeunit 50122, so the order of approval is
  enforced by workflow status, not by object-level permissions. If compliance
  requires object-level separation, reintroduce two thin role codeunits that
  delegate to 50122.
