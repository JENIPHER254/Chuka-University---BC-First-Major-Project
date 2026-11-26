# Chuka University .NET MVC Portals

Two independent ASP.NET Core MVC applications:

| Project | Port | Design reference |
| --- | --- | --- |
| `university_portal` | http://localhost:5030 | `frontend/` University Portal |
| `student_portal` | http://localhost:5032 | `student_portal/` Student Portal |

Both reuse the existing `frontend/app/globals.css` (plus `student_portal/student-portal.css` for the student colours) and the existing `auth-visual.webp` asset.

## Run

```bash
cd .NET/university_portal && dotnet run
cd .NET/student_portal && dotnet run
```

## Business Central

Connection settings live in the `BusinessCentral` section of each `appsettings.json`.
`university_portal` uses the SOAP endpoint; `student_portal` still uses the OData API pages.

### university_portal — SOAP

| Setting | Meaning |
| --- | --- |
| `BaseUrl` | SOAP root, e.g. `http://localhost:7047/BC260/WS` |
| `CompanyName` | Company segment of the SOAP URL, e.g. `CRONUS Chuka University` |
| `ActionService` | Name the codeunit is published under (`ChukaAdmissionsManagement`) |
| `AuthMode` | `ntlm` (Windows credentials) or `basic` (web service access key) |
| `Username` / `Password` / `AccessKey` | Credentials for the chosen mode |

Every call posts a SOAP envelope to
`{BaseUrl}/{CompanyName}/Codeunit/{ActionService}`, using the codeunit namespace
`urn:microsoft-dynamics-schemas/codeunit/{ActionService}`. Parameter elements must match the AL
parameter names exactly (`ApplicationNo`, not `applicationNo`), so the client Pascal-cases the
camel-case payload properties as it writes the envelope.

- Reads call `ReadRecords(EntityName, FilterField, FilterValue)` on codeunit 50122, a new
  `[ServiceEnabled]` procedure that returns a JSON array. Its field names match the API pages
  they replace (`students`, `studentApplications`, `programmes`, `academicYears`, `semesters`,
  `units`, `semesterRegistrations`, `unitRegistrations`, `studentCharges`, `invoiceLinks`,
  `portalUsers`), so the models, controllers and views are unchanged. Filtering is server-side
  on the fields the portal filters by; ordering and top are applied in the client.
- Writes call the published procedures directly over SOAP: `CreateApplication`,
  `SubmitApplication`, `ConfirmApplicationPayment`, `ApproveAsHOD`/`RejectAsHOD`,
  `ApproveAsDean`/`RejectAsDean`, `IssueAdmissionLetter`, `SignAdmissionLetter`,
  `StudentNoForApplication`, `CreateSemesterRegistration`, `RegisterUnit`,
  `CommitRegistration`, `CreatePortalUser`, `SetPasswordCredential`, `GetPasswordHash`,
  `TouchLastLogin`.

`ReadRecords` exists in source (`AL/src/Admissions/Codeunits/CHUKAAdmissionsManagement.al`) but
must be built and published to the BC260 instance before the portal can read; the extension is
not deployed from this repository. The SOAP web-service listener must also be running (port
7047 by convention) — SOAP calls return the fault text if it is not, and the portal surfaces
that text rather than a generic error.

### student_portal — OData

`BaseUrl` stays at the OData root (`http://localhost:7048/BC260`); reads use the published API
pages and writes use OData V4 actions on the same codeunit. `CompanyId` optionally skips company
discovery.

The default company is `CRONUS Chuka University` because it is the company that currently holds the
extension data (programmes, portal users, applications, students, registrations).

## Sign-in

Portal accounts are read from `CHU Portal User` (table 50176). Passwords are verified locally against
the scrypt hash returned by `GetPasswordHash`; the account role decides which portal may sign in.
The University Portal accepts staff roles, the Student Portal accepts `STUDENT` only.

## URL reference

- `http://localhost:7048/BC260` — OData root (`student_portal`)
- `http://localhost:7047/BC260/WS` — SOAP root (`university_portal`)
