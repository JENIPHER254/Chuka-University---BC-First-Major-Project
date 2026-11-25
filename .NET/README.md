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

All connection settings live in the `BusinessCentral` section of each `appsettings.json`:

| Setting | Meaning |
| --- | --- |
| `BaseUrl` | Server instance, e.g. `http://localhost:7048/BC260` |
| `CompanyName` | Business Central company; the company id is discovered from it |
| `CompanyId` | Optional GUID; skips company discovery |
| `ActionService` / `PortalService` | Published codeunit service name (`ChukaAdmissionsManagement`) |
| `AuthMode` | `ntlm` (Windows credentials) or `basic` (web service access key) |
| `Username` / `Password` / `AccessKey` | Credentials for the chosen mode |

The default company is `CRONUS Chuka University` because it is the company that currently holds the
extension data (programmes, portal users, applications, students, registrations). The requested
`CRONUS Lakeside Collage` company exists on the same server but its extension tables are empty; to
use it, change `CompanyName` (or set `BusinessCentral__CompanyName`).

### Reads and writes

- Reads use the published API pages `studentApplications`, `students`, `programmes`,
  `academicYears`, `semesters`, `units`, `semesterRegistrations`, `unitRegistrations`,
  `studentCharges`, `invoiceLinks` and `portalUsers`.
- Writes call the real procedures on codeunit 50122 as OData V4 actions
  (`CreateApplication`, `CreatePublicApplication`, `SubmitApplication`, `ConfirmApplicationPayment`,
  `ApproveAsHOD`/`RejectAsHOD`, `ApproveAsDean`/`RejectAsDean`, `IssueAdmissionLetter`,
  `SignAdmissionLetter`, `CreateSemesterRegistration`, `RegisterUnit`, `CommitRegistration`,
  `CreatePortalUser`, `SetPasswordCredential`, `GetPasswordHash`, `TouchLastLogin`).

The SOAP listener on port 7047 is not running on this deployment (`/WS/` also answers 503), while
the identical procedures are served as OData V4 unbound actions on the same instance. The client
therefore targets that live surface; no Business Central response is simulated.

## Sign-in

Portal accounts are read from `CHU Portal User` (table 50176). Passwords are verified locally against
the scrypt hash returned by `GetPasswordHash`; the account role decides which portal may sign in.
The University Portal accepts staff roles, the Student Portal accepts `STUDENT` only.
