# Onboarding — the application-to-registration lifecycle

Read this first if you are new to the extension. It follows one student from a
public application to a committed semester registration and names the objects you
will touch at each step. Deeper detail lives in [`codeunits.md`](codeunits.md),
[`architecture.md`](architecture.md) and [`data-model.md`](data-model.md).

## In one picture

```
Draft ──fee paid──► Submitted ──HOD──► HOD Approved ──Dean──► Approved
                                                               │ (same transaction)
                                                               ▼
                                              Customer created, Pending Admission
                                                               │
                                            Registrar issues letter → Admitted
                                                               │
                                            VC signs letter → Letter Signed
                                                               │
                                        Invoice generated, posted, paid
                                                               │
                        Registration Open ──units added──► Registered
```

## Stage 0 — one-time setup (BC administrator)

| Object | Purpose |
| --- | --- |
| Page 50111 `CHU University Setup` / table 50110 | Singleton configuration: number series, posting groups, cash-receipt journal, fee accounts, default upfront % |
| Codeunit 50120 `CHUKA Setup Management` | Creates the default series (CHUAPP / CHUADM / CHUREG) on first use and exposes the phase gates |

Nothing else works until the application series exists; every flow calls a gate
(`CheckApplicationSetup`, `CheckAdmissionSetup`, `CheckRegistrationSetup`,
`CheckCashReceiptSetup`) and fails with the list of missing fields rather than a
raw `TestField` message. Master data next: programmes (50130), academic years
(50133), semesters (50136), units (50139), programme-unit allocation (50142) and
charges (50180).

## Stage 1 — the application arrives

Two entry points, one implementation:

| Path | Objects |
| --- | --- |
| Applicant portal (Node → OData) | Action `CreatePublicApplication` on codeunit **50122** → same codeunit's `CreateFromJson` + `CreateApplicantCustomer` |
| Staff, in Business Central | Page 50151 `CHU Application` (list 50152), or the `CreateApplication` action on 50122 → `CreateFromJson` |

Result: a **Draft** record in table 50150 with the number from the application
series. `CreateFromJson` never accepts `Status` or `Application Fee Status` from
the caller — the record is always Draft and Not Paid, so a caller cannot skip the
workflow or the fee. The public path also creates the Customer early (status
`Not Admitted`) so the applicant can be tracked before admission.

## Stage 2 — the fee

`ConfirmApplicationPayment` on **50122** records payer, payment code, date and
amount, flips `Application Fee Status` to Paid, and writes one balancing line to
the cash-receipt journal (standard `Gen. Journal Line` + extension 50164). An
administrator may instead set the fee status to `Waived` on the page.

Submitting without Paid or Waived fails.

## Stage 3 — submission

`SubmitApplication` (**50122** → `ValidateSubmission`) checks: names, at least one
of National ID / Passport, programme, academic year, status still Draft, programme
not blocked, fee paid/waived, and no other active application with the same
identifier in the same academic year. On success `Status = Submitted`.

## Stage 4 — HOD decision

| Action | Codeunit | Result |
| --- | --- | --- |
| Approve | 50122 `ApproveAsHOD` | `HOD Approved`, approver + timestamp |
| Reject | 50122 `RejectAsHOD` | `Rejected` + reason |

The HOD page is 50151; permission set 50170 `CHU HOD`.

## Stage 5 — Dean decision (this is also admission)

`ApproveAsDean` requires `HOD Approved`, sets `Approved` **and admits the student in
the same transaction**: `AdmitApplication` → `CheckAdmissionEligibility` →
`EnsureAdmittedCustomer` → `CreateStudentAndCustomer`.

| Object | Role in admission |
| --- | --- |
| Table 50165 `CHU Student` (backed by Customer) + tableextension 50199 | Student master: names, DOB, gender, National ID, programme, academic year, application no., admission date/status |
| Customers (standard) | The actual record created; posting groups come from setup |
| Codeunit 50120 | `CheckAdmissionSetup` gate before any customer is written |

Duplicate prevention is two-sided: by application number and by National ID. If
either fails, the Dean's approval rolls back with it. Rejection: `RejectAsDean`.

## Stage 6 — admission letters

| Step | Who | Codeunit | Customer status |
| --- | --- | --- | --- |
| Issue letter | Registrar | 50122 `IssueAdmissionLetter` (+ `AdmitStudent` runs report 50156) | `Admitted` |
| Sign letter | Vice-Chancellor | 50122 `SignAdmissionLetter` | `Letter Signed` |

Both steps are once-only and ordered: signing before issuing is refused.

## Stage 7 — billing (before registration)

| Action | Codeunit 50121 | Effect |
| --- | --- | --- |
| Generate invoice | `GenerateStudentInvoice` | One standard Sales Invoice for unbilled mandatory charges (programme + global, stage 0), plus a link row per charge in table 50147 |
| Post invoice | standard BC | Makes the invoice creditable and payable |
| Credit a charge | `CreateCreditMemo` | Standard Sales Credit Memo for one billed charge on a **posted** invoice; the link is marked credited |

The link rows are what the payment formula reads; that is why only this codeunit
writes them. Permission set 50173 `CHU FINANCE`.

## Stage 8 — semester registration

| Step | Codeunit 50121 | Gate |
| --- | --- | --- |
| Open registration | `CreateSemesterRegistration` | Admitted customer, not blocked, programme not blocked, semester not ended, no duplicate registration for that student+semester |
| Add units | `RegisterUnit` → `ValidateUnitForRegistration` (also runs from the line table's `OnInsert`) | Unit exists/unblocked, allocation at that stage, no duplicate in this or another registration, **payment threshold met now** |
| Commit | `CommitRegistration` | Re-checks the threshold, then lines and header become Registered with user/timestamp |
| Cancel | `CancelRegistration` | Open registrations only; committed ones are the audit trail |

Pages: 50197 header, 50199/50146 lines. Status enum 50103. The threshold comes
from programme `Upfront Payment %` when > 0, else setup default; the percentage is
computed from invoice links minus remaining customer-ledger amounts.

## Where each role lives

| Permission set | Main surfaces |
| --- | --- |
| 50169 `CHU ADM OFFICER` | Applications (50151/50152), submission, fee, letters |
| 50170 `CHU HOD` | Applications, HOD approve/reject |
| 50171 `CHU DEAN` | Applications, Dean approve/reject (which admits) |
| 50172 `CHU REGISTRAR` | Students (50166/50167), registration, admission letters |
| 50173 `CHU FINANCE` | Invoices, invoice links (50149), credit memos |
| 50174 `CHU ADMIN` | Everything above + setup |
| 50162 `CHU Portal API` | Codeunit 50122 actions only — the Node service account, not a human |

## Integration in one paragraph

The Node backend never writes tables. Reads use the API pages 50183–50192
(programmes, years, semesters, units, applications, students, registrations, unit
registrations, charges, invoice links); writes go through `[ServiceEnabled]`
actions on codeunit **50122** — the admissions rules themselves, plus thin
delegates to 50121 for registration and billing. Publish 50122 under both service
names `admissionActions` and `portalUsers`. Portal credentials are
scrypt hashes produced by Node and stored opaquely in table 50176; AL exposes them
only through `GetPasswordHash`.
