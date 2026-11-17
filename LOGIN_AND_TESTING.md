# Chuka University — Login & Testing Guide

How to start the system, sign in as each role, and verify what works.

> **Read this first.** Sign-in, sessions and role enforcement are implemented and verified.
> **Business Central is not configured yet**, so every screen that reads university records
> returns `503 BC_NOT_CONFIGURED` instead of data. That is expected, not a broken login.
> See [§7](#7-what-you-will-actually-see) before you conclude anything is broken.
>
> **Re-verified 28 October 2026:** all seven accounts and the role matrix over HTTP, the
> negative login cases, logout revocation across two tokens, 158/158 API tests, a clean
> frontend type check, and the browser sign-in → reload → sign-out flow in headless Chrome.
> Rows still marked *Manual* need a human; [§13](#13-al-extension--publish-readiness) covers
> the AL package.

---

## 1. URLs and services

| Service | URL | Notes |
| --- | --- | --- |
| Login page | <http://localhost:3000/login> | Next.js frontend |
| Application | <http://localhost:3000> | Redirects to `/login` when signed out |
| API | <http://localhost:3001> | Express |
| API docs (Swagger) | <http://localhost:3001/docs/> | Interactive |
| Raw OpenAPI | <http://localhost:3001/docs/openapi.json> | JSON |
| Health | <http://localhost:3001/health> | Public, no token needed |

**Where the login endpoint is in Swagger:** `POST /api/v1/auth/login`, filed under the
**`System`** tag at the bottom of the page — not under an "Auth" heading. Open the
*System* group and you will find **Sign in** (marked with an open padlock, because it is
the one business endpoint that needs no token) and **Sign out** next to it.

---

## 2. Start the system

Two processes. Start the API first.

**Terminal 1 — API**

```bash
cd apis
npm install          # first time only
npm run dev          # http://localhost:3001
```

**Terminal 2 — frontend**

```bash
cd frontend
npm install          # first time only
npm run dev          # http://localhost:3000
```

Confirm the API is up before trying to sign in:

```bash
curl -s http://localhost:3001/health
```

```json
{ "success": true, "data": { "status": "ok", "environment": "development", "bcConfigured": false } }
```

`bcConfigured: false` is the Business Central gap, not a login problem.

### Configuration the frontend needs

`frontend/.env.local` must point at the API (already created):

```
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001
```

### Configuration the API needs

`apis/.env` — created from `.env.example`. Relevant to login:

| Variable | Effect if unset |
| --- | --- |
| `AUTH_JWT_SECRET` | Development mode generates a **random secret per process**, so every API restart invalidates all tokens and signs everyone out. Set it (32+ chars) to stop that. |
| `AUTH_TOKEN_TTL_MINUTES` | Defaults to 60. |
| `AUTH_USERS_FILE` | Defaults to `apis/.auth/users.json`. |
| `CORS_ORIGIN` | Defaults to `http://localhost:3000`. If you run the frontend on another port, login fails with a network error. |

Generate a secret:

```bash
cd apis && node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 3. Accounts

All accounts live in **`apis/.auth/users.json`** — a git-ignored file written by
`scripts/create-user.js`. Passwords are stored as **scrypt hashes only**; they cannot be
read back out of the file.

These are **development credentials**. Rotate them before any shared or deployed use
(see [§11](#11-managing-accounts)).

| # | Role (API) | Shows in the app as | Email | Password |
| --- | --- | --- | --- | --- |
| 1 | `ADMIN` | System Administrator | `admin@chuka.ac.ke` | `poYqqrBk65KfzQPnbnHfQvX4` |
| 2 | `ADMISSIONS_OFFICER` | Admissions Officer | `admissions@chuka.ac.ke` | `oq_7-DM53nW1zOsBYPPIpQ` |
| 3 | `HOD` | Head of Department | `hod@chuka.ac.ke` | `Zp-Je6BtbY6bY7t_OC4HEA` |
| 4 | `DEAN` | Dean | `dean@chuka.ac.ke` | `Ju-DwM9FWe76cydzb7u1eQ` |
| 5 | `REGISTRAR` | Registrar | `registrar@chuka.ac.ke` | `E508NVagu00pkQE9WDhOBg` |
| 6 | `FINANCE` | Finance Officer | `finance@chuka.ac.ke` | `Rh0qZl0b9MxvMecWPB5CDw` |
| 7 | `STUDENT` | Student | `student@chuka.ac.ke` | `1FxVmmGU4E1e2-JSFnh8ig` |

All seven were created and each was verified to sign in successfully.

### Roles that cannot have an account

| Role in the UI | Why there is no account |
| --- | --- |
| **Vice-Chancellor** | No `VC` role exists in the API, and no VC approval stage exists in the AL extension. The UI screens remain in the sidebar definition but no sign-in can reach them. |
| **Lecturer** | No lecturer role or object exists in the API or in the AL extension. |

### About the student account

`student@chuka.ac.ke` signs in, but **every endpoint returns 403** for it. There is no
student permission set in AL and no "my records" read surface yet, so the student role is
recognised and deliberately granted nothing. The student dashboard renders with mock data
only.

---

## 4. Signing in (browser)

1. Open <http://localhost:3000/login>.
2. Enter an email and password from the table above.
3. Click **Sign In**.

What happens:

- The form posts to `POST /api/v1/auth/login`.
- The API verifies the scrypt hash and returns a JWT (60-minute lifetime).
- The token is stored in `sessionStorage` — or `localStorage` if you ticked **Remember me**.
- You are returned to the page that sent you to the sign-in screen (`?next=`), or to `/` if you came in directly. Only same-origin paths are honoured, so a crafted link cannot redirect you off-site.
- The sidebar shows only the navigation your role allows.

| Symptom | Meaning |
| --- | --- |
| *"Invalid email or password"* | Wrong password or unknown email — the API returns the **same** message for both on purpose, so the form never reveals which accounts exist. |
| *"Your portal account is not active yet…"* | The password was correct, but the account is a disabled **staff** account. Students may sign in while their application is pending. Exact credentials are required before this is shown, so it reveals nothing about unknown emails. |
| *"Cannot reach the API at …"* | The API is not running, or `NEXT_PUBLIC_API_BASE_URL` / `CORS_ORIGIN` do not match. |
| *"Enter a valid email address"* / *"Password is required"* | Client-side check; nothing was sent. |

**Forgot password?** Deliberately not available: the API sends no email and has no reset
endpoint, so the dialog says so instead of pretending to send mail. An administrator sets a
new credential with `node scripts/set-portal-password.js --email <email> --password-stdin`.

---

## 5. Signing in (API / curl)

```bash
TOKEN=$(curl -s -X POST http://localhost:3001/api/v1/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"registrar@chuka.ac.ke","password":"E508NVagu00pkQE9WDhOBg"}' \
  | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>console.log(JSON.parse(d).data.accessToken))")

echo "$TOKEN" | cut -c1-24        # sanity check: a JWT starts eyJ...
```

Use it:

```bash
curl -s -H "authorization: Bearer $TOKEN" http://localhost:3001/api/v1/auth/me
curl -s -H "authorization: Bearer $TOKEN" "http://localhost:3001/api/v1/students?top=2"
curl -s -X POST http://localhost:3001/api/v1/auth/login \
  -H 'content-type: application/json' -d '{"email":"admin@chuka.ac.ke","password":"wrong"}'
```

Sign out and prove the token is dead:

```bash
curl -s -X POST -H "authorization: Bearer $TOKEN" http://localhost:3001/api/v1/auth/logout
# { "success": true, "data": { "signedOut": true }, "message": "Signed out. All access tokens for this account are now invalid." }

curl -s -o /dev/null -w '%{http_code}\n' -H "authorization: Bearer $TOKEN" http://localhost:3001/api/v1/auth/me
# 401
```

---

## 6. Sessions, refresh and logout

| Behaviour | How it works |
| --- | --- |
| **Page refresh** | The session survives. The token and the display name/role are in storage and are restored on load, so you stay signed in until the token expires (60 min) or the API restarts with an ephemeral secret. |
| **Session expiry** | `getSession()` refuses a session whose token is missing or expired, so the next page load sends you to `/login` rather than leaving a half-working screen. |
| **Any `401`** | The API client drops the token and raises `erp:unauthorized`; the shell clears the UI session and sends you to `/login`, instead of leaving a page showing stale data. |
| **Logout** | Calls `POST /api/v1/auth/logout` while the token is still present, then clears the token and cached user and redirects to `/login`. If the API is unreachable the local session is still destroyed — signing out on a shared machine must not depend on the network. |
| **Server-side revocation** | **Implemented.** Every token carries `ver`, the account's revocation counter; the API compares it with the stored record on every request. Logging out raises the counter, so the presented token *and every other token for that account* stop working immediately — not at expiry. Disabling the account, deleting it, or changing its password or role ends its tokens the same way. |
| **Scope of revocation** | Per **account**, not per device: signing out on one browser also signs that user out elsewhere. That is the honest trade for having no session table — a per-token revocation list would need one. |
| **What is *not* revoked** | Tokens minted before this endpoint existed carry no `ver` and live out their 60 minutes. There is still no refresh token. |

To test logout and expiry, see tests 6–10 in [§9](#9-test-checklist).

---

## 7. What you will actually see

Business Central is unconfigured, so data screens fail loudly rather than inventing rows.

| Screen | What appears now | Why |
| --- | --- | --- |
| Footer badge | **API: connected · BC not configured** (amber) | `/health` answers, `bcConfigured` is false |
| Administrator / Admissions dashboard | Four cards showing `—`, with a red banner: *"The API is running, but Business Central is not configured yet…"* and a **Retry** button | `GET /api/v1/dashboard/summary` → `503 BC_NOT_CONFIGURED` |
| Academic years | Table empty with the same message and Retry | `GET /api/v1/academic-years` → `503` |
| Applications, students, registration, finance | Mock rows (Phase 3 wiring pending) | No API call yet |
| Sidebar / navigation | Works, filtered by your role | Client-side, from the token's role |

To make the data screens work, fill in `apis/.env`:

```
BC_AUTH_MODE=ntlm
BC_COMPANY_ID=<company GUID>
BC_COMPANY_NAME=<company name>
BC_USERNAME=<DOMAIN\user or user>
BC_PASSWORD=<windows password>
```

then `cd apis && node scripts/bc-probe.js` (read-only) and restart the API.

---

## 8. Role access matrix (verified)

Measured by signing in as each account and calling four endpoints.
`503` means **authorised** — the role check passed and Business Central is what failed.
`403` means the role is not allowed by that route.

| Account | programmes | applications | charges | dashboard |
| --- | --- | --- | --- | --- |
| `admin@chuka.ac.ke` | 503 | 503 | 503 | 503 |
| `admissions@chuka.ac.ke` | 503 | 503 | **403** | 503 |
| `hod@chuka.ac.ke` | 503 | 503 | **403** | 503 |
| `dean@chuka.ac.ke` | 503 | 503 | **403** | 503 |
| `registrar@chuka.ac.ke` | 503 | 503 | 503 | 503 |
| `finance@chuka.ac.ke` | 503 | **403** | 503 | 503 |
| `student@chuka.ac.ke` | **403** | **403** | **403** | **403** |

This matches the route definitions exactly. Write operations are gated more tightly still —
for example only `FINANCE`/`ADMIN` may generate an invoice, and only `REGISTRAR`/`ADMIN` may
commit a registration.

### Which pages each role can navigate to

Defined in `frontend/lib/roles.ts`:

| Role | Pages |
| --- | --- |
| System Administrator | everything |
| Admissions Officer | Applications, Application Approvals, Admitted Students, Admission Letters, Applications Register, Approval Status, Admissions Report |
| Registrar | Admitted Students, Admission Letters, Programs, Academic Years, Semesters, Semester Registration, Unit Registration, Registration Report |
| Finance Officer | Student Charges, Fee Payments, Fee Balances, Fee Reports |
| Head of Department | Department Workspace, HOD Review, Applications, Admitted Students, Programs, Program Units, Academic Years, Semesters, Semester Registration, Unit Registration, Registration Report |
| Dean | Department Workspace, Dean Approval, Applications, Admitted Students, Programs, Program Units, Semester Registration, Unit Registration, Registration Report |
| Student | Applications, Semester Registration, Unit Registration, Fee Payments |

Navigation is presentation only. The API is what actually enforces the role.

---

## 9. Test checklist

Legend: **Automated** = executed; **Manual** = requires a browser and your eyes;
**Not supported** = a real limitation, described honestly.

| # | Test | Status | How to run / result |
| --- | --- | --- | --- |
| 1 | Valid credentials log in | **Automated — pass** | Every one of the 7 accounts returned `200` with its correct role. |
| 2 | Incorrect password rejected | **Automated — pass** | `401`, `"Invalid email or password"`. |
| 3 | Unknown user rejected | **Automated — pass** | `401`, byte-identical message and timing path to #2. |
| 4 | Inactive user cannot log in | **Automated — pass** | A user with `active: false` and the correct password returns `403 ACCOUNT_INACTIVE`; a wrong password still returns the generic `401`. |
| 5 | Missing / invalid input rejected | **Automated — pass** | `{}` → `400 VALIDATION_ERROR`; bad email → `400`; malformed JSON → `400 "The request body is not valid JSON"`. |
| 6 | Logged-out user cannot reach protected APIs | **Automated — pass** | No token → `401 UNAUTHENTICATED` on every `/api/v1` route except login. |
| 6b | Logged-out user cannot reach protected pages | **Automated — pass** | Headless Chrome with empty storage, opening `http://localhost:3000/` lands on `/login`. (Client-side redirect; the pages are static, so the API remains the real gate.) |
| 7 | Logout clears authentication state | **Automated — pass** | API: `POST /auth/logout` → `200 {signedOut:true}`, and the same token then gets `401` from `/auth/me` **and** from a data endpoint. Browser: clicking the shell's **Sign out** button returns to `/login`, empties `erp.token` and `erp.session` in both storages, and the token it just used is then rejected with `401`. |
| 8 | Reusing invalidated credentials fails | **Automated — pass** | Log in twice (two tokens), log out with the first: both are `401` afterwards, and signing out a second time with the dead token is `401`. A fresh login works. Other accounts are unaffected. |
| 9 | Refresh preserves a valid session | **Automated — pass** | Sign in, then reload `/` — the portal renders again with the same role (checked in headless Chrome). Restart the API with `AUTH_JWT_SECRET` unset and you will be signed out instead. |
| 10 | Seed creates a usable account, no duplicates | **Automated — pass** | Re-running `create-user.js` for an existing email exits `1` with *"already exists"* and writes nothing. `--update` edits in place (id, `createdAt` and disabled state preserved) and refuses an unknown email. `--password-env` from an unset variable, and two password sources at once, both exit `1`. |
| 11 | Student/customer records and BC integration intact | **Automated — pass** | `cd apis && npm test` → **158/158 passing**, including the BC client, URL builder, mappers and pagination. No AL object was modified, and no student/customer record is copied into the API. |
| 12 | Existing pages and navigation still work | **Automated + Manual** | `npx tsc --noEmit` clean, `next build` succeeds; click through the sidebar as each role for visual confirmation. |
| 13 | Login form behaviour in a browser | **Automated — pass** | Headless Chrome: a wrong password shows *"Invalid email or password"* and keeps the token stores empty; an invalid email and an empty password are stopped client-side; **Remember me** writes `erp.token` to `localStorage` instead of `sessionStorage` and keeps the Registrar role; `?next=/finance` lands on `/finance` while `?next=//evil.example` falls back to `/`. |

### Run the automated suites

```bash
cd apis && npm test                 # 158 tests, no live BC needed
cd frontend && npx tsc --noEmit      # type check
cd frontend && npm run build         # production build
```

The browser rows (6b, 7, 9, 13) were driven for this verification with a throwaway
headless-Chrome script over the DevTools protocol against the running dev servers. There is
no committed end-to-end harness yet — that is a Phase 8 candidate, not a claim that these
rows re-test themselves.

---

## 10. Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| *"No users exist yet — seed the database first"* | **This message does not exist in this codebase** (searched: `apis/src`, `apis/scripts`, `apis/docs`, `apis/README.md`). It is not produced by this API. You are almost certainly talking to a different server, an older build, or another project on port 3001. Confirm: `curl -s http://localhost:3001/health` — this API answers `{"data":{"status":"ok",…}}`. There is no database to seed; users live in `apis/.auth/users.json`. |
| *"Cannot reach the API"* on login | API not running, wrong port, or `CORS_ORIGIN` ≠ your frontend origin. |
| Signed out after every API restart | `AUTH_JWT_SECRET` is unset, so the secret is regenerated per process. Set it. |
| `401` immediately after signing in | The token expired, or the API restarted. Sign in again. |
| `403` on a screen that should work | The role is not permitted for that route — check [§8](#8-role-access-matrix-verified). |
| `503 BC_NOT_CONFIGURED` | Expected until `apis/.env` has the `BC_*` values. Not an auth failure. |
| Dashboard shows `—` for every card | Same cause: the numbers come from Business Central. |
| Login works but the sidebar looks empty | A role with few pages (e.g. Finance Officer sees only Finance + Reports). |

---

## 11. Managing accounts

Users live in `apis/.auth/users.json`. The API re-reads the file when it changes, so edits
take effect without a restart.

```bash
cd apis

# List accounts (no password is ever shown)
node scripts/create-user.js --list

# Add one
node scripts/create-user.js \
  --email new.staff@chuka.ac.ke \
  --name "Full Name" \
  --role REGISTRAR \
  --password '<a long passphrase>'

# Rotate one password: there is no --update flag, so remove and re-add
node -e "const f='.auth/users.json';const fs=require('fs');const d=JSON.parse(fs.readFileSync(f));d.users=d.users.filter(u=>u.email!=='registrar@chuka.ac.ke');fs.writeFileSync(f,JSON.stringify(d,null,2))"
node scripts/create-user.js --email registrar@chuka.ac.ke --name "David Karanja" --role REGISTRAR --password '<new passphrase>'

# Disable an account without deleting it (login is then refused)
node -e "const f='.auth/users.json';const fs=require('fs');const d=JSON.parse(fs.readFileSync(f));d.users.find(u=>u.email==='finance@chuka.ac.ke').active=false;fs.writeFileSync(f,JSON.stringify(d,null,2))"

# Start over completely
rm .auth/users.json
```

Valid `--role` values: `ADMISSIONS_OFFICER`, `HOD`, `DEAN`, `REGISTRAR`, `FINANCE`, `ADMIN`,
`STUDENT`. Anything else is refused.

`apis/.auth/` is git-ignored — these accounts are never committed.

Prefer a pipe over `--password`, which is visible in your shell history and in `ps`:

```bash
printf '%s' "$NEW_PASSWORD" | node scripts/create-user.js --email registrar@chuka.ac.ke \
  --password-stdin --update
```

Changing a password **or a role** through `--update` also ends that account's existing
sessions (it bumps the revocation counter), so a demoted user cannot keep acting on the
old role until their token expires.

---

## 12. Security notes and known limitations

Working as designed:

- Passwords are scrypt-hashed (`N=16384, r=8, p=1`, per-password salt); the hash format
  carries its parameters, so they can be raised later without invalidating users.
- Wrong password and unknown email are indistinguishable (`401`, same message, same
  verification cost) — no account enumeration. An inactive account is only named after
  its password has been verified, so the disabled state is not an enumeration oracle.
- The role comes from the signed token only. A role in a request body is ignored, and the
  browser cannot promote itself by editing state.
- Business Central credentials live only in `apis/.env` and are never sent to the browser.
- Login is not the frontend's decision: hiding a page does not grant access, and the API
  independently checks every request.

Known limitations:

1. **Revocation is per account, not per device.** Signing out anywhere ends all of that
   user's sessions. Fine for staff accounts; not a per-session kill switch. Tokens issued
   before the `/logout` endpoint existed (no `ver` claim) still expire on their own.
   There are no refresh tokens.
2. **Token stored in `sessionStorage`/`localStorage`**, readable by any script on the page.
   HTTP-only cookies were not adopted (that would change the authentication mechanism for
   every endpoint and needs CSRF handling); worth revisiting before production.
3. **No login rate limiting.** Each attempt costs one scrypt verification, so the endpoint
   can be made to spend CPU deliberately. Keep the API on a trusted network.
4. **First-login restriction.** An account created by an administrator starts with the
temporary password `12345678` and is restricted to the change-password screen until it is
replaced; the API enforces this, not only the frontend.
5. **Public registration creates a Draft application.** AL only accepts submission once the
application fee is paid or waived, so the public form cannot mark its own application
submitted. The applicant's portal account is provisioned inactive and is activated after
the admission letter is signed, but the applicant can sign in and track the application
once they have set a password.
6. **`STUDENT` can sign in but do nothing** — no AL permission set and no student read
   surface exist yet.
7. **The API binds to `127.0.0.1` by default** and allows only `CORS_ORIGIN`. Do not expose
   it to a campus network without TLS and rate limiting.
8. **Passwords in this document are development credentials.** Portal accounts live in
   Business Central now; rotate the credentials there and remove them from this document
   before sharing it.

---

## 13. AL extension — publish readiness

The extension in `AL/` is **built and current; it is not deployed.** Deploying needs a
Business Central instance and a signed-in BC session, neither of which this machine has, so
nothing was pushed. Nothing in the AL sources was changed by this verification.

| Check (28 Oct 2026) | Result |
| --- | --- |
| Package | `AL/ChukaUniversity_ChukaUniversityAdmissionsRegistration_1.0.0.3.app`, 117 KB |
| Built by | AL Language Extension 18.1.2842859 / compiler 18.1.43.24897, manifest timestamp `2026-10-28T08:23:41Z` |
| Matches the sources | all **75** `.al` files inside the package are byte-identical to `AL/src`; only the RDLC layouts are compiled in rather than carried as source |
| Contents | 75 objects, all inside 50100–50199: codeunit **50193** `CHU Admissions API`, codeunit **50194** `CHU Application Intake`, API pages **50183–50192**, permission sets 50169–50175 |
| Identity | manifest, `AL/app.json` and the file name all agree: publisher `ChukaUniversity`, app id `3b7703dc-cfbb-4f37-a09b-1f1392e023e2`, version **1.0.0.3**, platform 26.0.0.0 |
| Integrity | `unzip -t` reports no errors in the compressed data |

An in-place rebuild was not possible in this session: `dotnet` has the runtime but **no
SDK**, and neither `alc` nor the VS Code AL build was available. That does not leave the
artifact stale — every `.al` file predates the package and the copies inside it are
identical — but the *next* source change must be compiled in VS Code, not here.

One quirk worth knowing: `.app` files start with a 40-byte `NAVX` prologue, so plain
`unzip` prints *"40 extra bytes at beginning"* and exits non-zero. `unzip -t` still ends
with *"No errors detected"*; the warning is not a corrupt package.

### To publish it

1. Open `AL/` in VS Code (AL Language extension, `.alpackages` symbols already present) and
   run **AL: Publish without Debugging** against the BC260 instance, or press F5. It installs
   as an upgrade of the same app id — do not publish 1.0.0.3 alongside 1.0.0.2.
2. In BC, publish codeunit **50193** as a web service of type *Codeunit*, with the name that
   `BC_ACTION_SERVICE` expects (default `admissionActions`). Without it every write endpoint
   answers `502 BC_OPERATION_NOT_FOUND`.
3. Fill the `BC_*` values in `apis/.env` (§7), then `cd apis && node scripts/bc-probe.js` and
   restart the API. `/health` should report `bcConfigured: true`.
