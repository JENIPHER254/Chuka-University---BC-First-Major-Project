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
