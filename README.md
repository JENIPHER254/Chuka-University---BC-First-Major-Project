# Chuka University Admissions and Registration

The repository contains a Business Central extension, an API, two Next.js
frontends, and two ASP.NET Core MVC portals. The Next.js frontends use the API;
the .NET portals connect to Business Central directly.

## Projects and stacks

| Project | Stack | Local URL |
| --- | --- | --- |
| `AL/` | Microsoft Dynamics 365 Business Central AL extension (platform 26, runtime 15.2) | Business Central |
| `apis/` | Node.js 24+, Express 5, JavaScript | http://localhost:3001 |
| `frontend/` | Next.js 16, React 19, TypeScript, Tailwind CSS 4 | http://localhost:3000 |
| `student_portal/` | Next.js 16, React 19, TypeScript, Tailwind CSS 4 | http://localhost:3002 |
| `.NET/university_portal/` | ASP.NET Core MVC, C#, .NET 10 | http://localhost:5030 |
| `.NET/student_portal/` | ASP.NET Core MVC, C#, .NET 10 | http://localhost:5032 |

## Portal screenshots

### Student portal

![Student portal sign-in screen](docs/img/student%20portal.PNG)

### Management / University portal

![Management / University portal sign-in screen](docs/img/management%20portal.PNG)

## Requirements source

This project uses the [Functional Requirements Document (FRD) — Student
Admission & Registration System](docs/FRD%20%E2%80%93%20Student%20Admission%20%26%20Registration%20System.pdf).

## Launch

### Business Central extension

Requires a Business Central 26 on-premises environment and the AL Language
extension in VS Code. Open `AL/` in VS Code, configure `.vscode/launch.json` for
your environment, download symbols with **AL: Download Symbols**, then press
**F5** to build and publish.

### API

Requires Node.js 24 or later. Configure Business Central and authentication
settings in a local `.env` file before starting:

```powershell
cd apis
Copy-Item .env.example .env
# Edit .env with your local Business Central and authentication settings
npm install
npm run dev
```

### Staff Next.js frontend

Requires Node.js and pnpm. Start the API first, then configure the API URL:

```powershell
cd frontend
Copy-Item .env.example .env.local
npm install
npm run dev
```

### Student Next.js portal

Requires Node.js. Start the API first:

```powershell
cd student_portal
Copy-Item .env.example .env.local
npm install
npm run dev
```

### ASP.NET Core MVC portals

Requires the .NET 10 SDK. Each portal can be run separately:

```powershell
dotnet run --project .NET\university_portal\UniversityPortal.csproj
dotnet run --project .NET\student_portal\StudentPortal.csproj
```

The University Portal uses Business Central SOAP services; the .NET Student
Portal uses Business Central OData. Configure the Business Central connection in
each portal's `appsettings.json` or development settings.

## More information

- [API documentation](apis/README.md)
- [Student portal notes](student_portal/README.md)
- [Student registration process](STUDENT_REGISTRATION_README.md)
- [Login and testing](LOGIN_AND_TESTING.md)
