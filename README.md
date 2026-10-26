# Chuka University — Admissions & Registration (Frontend UI Prototype)

This is a **frontend-only prototype** of the Chuka University student admissions,
registration and fee management portal. There is **no backend, no database and no
real authentication** — everything runs on mock data in the browser.

## Getting started

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000

- `/login` — sign-in screen
- `/register` — guided multi-step student application wizard
- `/` — the portal (requires any sign-in; any password works)

## Demo test logins

Any email + **any password** will sign you in. The role each account lands on is
decided by a keyword in the email address:

| Email to type             | Dashboard you land on     |
| ------------------------- | ------------------------- |
| `admin@chuka.ac.ke`       | Administrator             |
| `admissions@chuka.ac.ke`  | Admissions Officer        |
| `registrar@chuka.ac.ke`   | Registrar                 |
| `finance@chuka.ac.ke`     | Finance Officer           |
| `lecturer@chuka.ac.ke`    | Lecturer                  |
| `student@chuka.ac.ke`     | Student                   |

Notes:

- Only the **email prefix keyword** matters (`admin`, `admissions`, `registrar`,
  `finance`, `lecturer`, `student`) — for example `my.student.mail@gmail.com`
  still opens the Student dashboard. An email containing none of the keywords
  falls back to the Administrator dashboard.
- Any password of 6+ characters passes validation.
- After signing in you can also preview every other role's dashboard from the
  avatar menu → **"Preview dashboards as (UI only)"**.
- Tick **Remember me** on the login form to keep the session across a browser
  restart; otherwise the session lives until the tab closes.

## What's included (mock / UI only)

- **Guided student application wizard** (`/register`): Account → Personal →
  Contact → Programme → Documents → Review, with a progress bar, per-step
  validation, and a final review step. Submission shows a "pending
  administrator approval" screen and stores **nothing**.
- **Dashboards for all six roles**: Administrator, Admissions Officer,
  Registrar, Finance Officer, Lecturer and Student, each fed by mock data in
  `frontend/lib/mock-data.ts`.
- **User Management (admin)**: staff table with search/filters/pagination, an
  add/edit modal, activate/deactivate toggles, and a student-registrations
  queue with Approve/Reject buttons. All actions flash a "(UI demo)" banner —
  nothing is saved, and the queue resets to seed data on refresh.
- **Role-filtered navigation**: the sidebar shows only the groups relevant to
  the active role.

## Project layout

```
frontend/
  app/            # Next.js App Router pages (login, register, portal)
  components/     # app shell, auth pages, dashboards, user management
  lib/
    auth.ts       # UI-only session handling + demo email→role mapping
    mock-data.ts  # all seed/demo data used across the UI
    roles.ts      # role definitions and sidebar groups
```

## Backend

There is intentionally **no backend integration** in this prototype. When the
API is ready, the place to start is `frontend/lib/auth.ts` — every page talks
only to that module for session handling, so swapping the demo implementations
for real API calls is the entry point for wiring up a backend.

---
Generated with Codebuff 🤖
Co-Authored-By: Codebuff <noreply@codebuff.com>
