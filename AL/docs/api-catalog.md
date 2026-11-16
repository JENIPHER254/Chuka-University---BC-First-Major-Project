# API Catalog — for future Node.js consumption

Base URL (verify against BC260): `http://localhost:7048/BC260/api/chukauniversity/admissions/v1.0/`

- Entity/company scoping: standard BC API v2.0 pattern — company-wide endpoints are `/companies({companyId})/{entitySetName}`; company id is listed from `/companies`.
- Authentication: your BC260 instance currently uses Windows (NTLM) auth per launch.json. For the Node backend prefer Basic/NTLM-capable credentials or configure Basic auth on the service tier; NTLM from Node needs a library (e.g. `httpntlm`). Verify what the instance exposes before wiring.
- Metadata: `GET {base}/$metadata` lists all entities/actions exactly as published — treat it as the authoritative contract when debugging.
- Page entities below are **read-only for business records** (Insert/Delete/Modify disabled on those API pages): writes go through the operations codeunit so validations cannot be bypassed.

## Read entities (GET; OData key in parentheses)

| Entity | Object | Notes |
|---|---|---|
| `programmes` (Code) | 50183 | CRUD-style master data access. |
| `academicYears` (Code) | 50184 | Master data. |
| `semesters` (Code) | 50185 | Master data. |
| `units` (Code) | 50186 | Master data. |
| `studentApplications` (Application No.) | 50187 | Read-only incl. status/approval audit fields. |
| `students` (No.) | 50188 | Read-only; includes Customer No. |
| `semesterRegistrations` (Registration No.) | 50189 | Read-only. |
| `unitRegistrations` (Registration No., Line No.) | 50190 | Read-only. |
| `studentCharges` (Charge Code) | 50191 | CRUD-style master data access. |
| `invoiceLinks` (Student, Charge, Semester, Invoice) | 50192 | Read-only billing references. |

## Operations — codeunit `CHUKA Admissions Management` (50122, `[ServiceEnabled]` OData actions)

There is no separate API codeunit: 50122 owns the admissions rules **and** is the published action surface. Publish it on the **Web Services** page (Object Type: Code Unit, Object Id 50122, Service Name e.g. `admissionActions`) and re-check the exact action URL in `$metadata`; actions are invoked with `POST`. Portal-account actions are on the same object and are reached through a second web-service entry for it (Service Name e.g. `portalUsers`, the Node layer's `BC_PORTAL_SERVICE`), so both existing service names keep working. Registration and billing actions (`CreateSemesterRegistration`, `RegisterUnit`, `CommitRegistration`, `GenerateStudentInvoice`, `CreateCreditMemo`) are thin delegates to codeunit 50121.

Only `[ServiceEnabled]` procedures are published; the business procedures they call are not exposed directly. `CreateApplication` is the action name for the business procedure `CreateFromJson`. The intake leaves `Status` at Draft and `Application Fee Status` at `Not Paid` by design — accepting either from a caller would bypass the approval workflow and the fee gate. There is still no operation to mark the fee paid: that happens on the application card in Business Central, which is why a Node-created application is usually submitted after a staff member records the payment.

| Action | Parameters | Returns | Main failures |
|---|---|---|---|
| `CreateApplication` | PayloadJson (JSON string) | application No. | Missing setup; invalid JSON; missing first/last name, programme or academic year; programme blocked; programme/year not found. Creates a **Draft** only — status and application-fee status are never taken from the caller. |
| `SubmitApplication` | ApplicationNo | — | Missing setup; draft-mandatory; identifiers; programme blocked; fee unpaid; duplicate application. |
| `ApproveAsHOD` | ApplicationNo, Comments | — | Status ≠ Submitted. |
| `RejectAsHOD` | ApplicationNo, Reason | — | Status ≠ Submitted. |
| `ApproveAsDean` | ApplicationNo, Comments | — | Status ≠ HOD Approved; admission failure rolls everything back. |
| `RejectAsDean` | ApplicationNo, Reason | — | Status ≠ HOD Approved. |
| `StudentNoForApplication` | ApplicationNo | admission No. | No student for that application. |
| `CreateSemesterRegistration` | StudentNo, SemesterCode | Registration No. | Student/customer missing or blocked; semester over; duplicate registration. |
| `RegisterUnit` | RegistrationNo, UnitCode, Stage | — | Header not open; unit blocked/not in programme at stage; duplicate unit; **payment threshold not met (%s paid, %s required)**. |
| `CommitRegistration` | RegistrationNo | — | Header not open; no units; threshold recheck fails at commit time. |
| `GenerateStudentInvoice` | StudentNo, SemesterCode | Invoice No. | Setup missing; student blocked; no eligible unbilled charges. |
| `CreateCreditMemo` | StudentNo, SemesterCode, ChargeCode | Credit Memo No. | Not billed/not credited-able; invoice not posted yet. |

## Error behavior

All operations raise normal AL errors; BC surfaces them as HTTP 4xx/5xx with the message text in the body — the Node layer should map message prefixes (e.g. `Student %1: payment threshold ...`) onto user-facing messages. Record IDs returned by actions (admission/registration/invoice numbers) are the keys into the read entities above.

## Suggested Node flow

1. `GET students` / `GET studentApplications` for dashboards.
2. `POST SubmitApplication` → `POST ApproveAsHOD` → `POST ApproveAsDean` (one call admits) → `StudentNoForApplication`.
3. `POST GenerateStudentInvoice`; the finance officer posts in the BC client; payments applied by standard processes.
4. `GET invoiceLinks` to display billing; `POST CreateSemesterRegistration` → `POST RegisterUnit`s (threshold enforced server-side) → `POST CommitRegistration`.
5. Dropped units: `POST CreateCreditMemo`.
