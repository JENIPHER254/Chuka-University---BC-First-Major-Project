# Chuka University — API layer

Node.js/Express integration layer between the React portal and the existing
Business Central AL extension (`../AL`, publisher `ChukaUniversity`, IDs
50100–50199). Business Central stays the system of record: this service performs
request validation, authentication and orchestration, and **every** business rule
is re-enforced inside AL.

```
Staff frontend (:3000) / Student Portal (:3002) → this API (:3001) → BC260 → BC records
```

## Status

| Phase | Delivered |
| --- | --- |
| 2 — Foundation | ✅ validated config, Express app, `/health`, request ids, structured logging, error envelope, CORS, graceful shutdown |
| 3 — BC connection | ✅ client, two auth transports, URL builders, error mapping, pagination, read-only probe. **Handshake verified live; successful BC authentication still needs valid Windows credentials.** |
| 4–5 — Reads | ✅ programmes, academic years, semesters, units, applications, students, charges, invoice links |
| 6 — Writes | ✅ application create/submit, HOD and Dean decisions, semester registration, unit registration, commit, invoice generation, credit memo |
| 7 — Auth | ✅ email+password → JWT, per-route role gates, BC-backed user provisioning, logout with real revocation, email-verified password recovery |
| later | refresh tokens, login rate limiting, registration reads for the portal, retries — Phase 8+ |

**No endpoint has returned real Business Central data yet.** Reads and writes are
verified against a mocked BC via an injected `fetch`; the only live interaction is
the consumer of `docs/business-central-connection.md` §2. Portal authentication,
role enforcement and login are verified live end to end.

## Endpoints

`/health` and `/docs` are public. **Everything under `/api/v1` except
`/auth/login` and the password-reset request/completion endpoints are public;
all protected endpoints require `Authorization: Bearer <token>`.**

**Reads are `GET` with query parameters** (`GET /api/v1/academic-years?top=2`) or a
path key for a single record (`GET /api/v1/academic-years/2026`). Creates use
`POST` with a JSON body. Registrar and Administrator can also update or delete
programmes, academic years, semesters and units using `PATCH`/`DELETE` with a
record code in the URL.

| GET | Query parameters | Single record |
| --- | --- | --- |
| `/api/v1/programmes` | `blocked`, `qualificationLevel`, `search`, `top`, `skip` | `/{code}` |
| `/api/v1/academic-years` | `top`, `skip` | `/{code}` |
| `/api/v1/semesters` | `academicYearCode`, `top`, `skip` | `/{code}` |
| `/api/v1/units` | `blocked`, `search`, `top`, `skip` | `/{code}` |
| `/api/v1/applications` | `status`, `programmeCode`, `academicYearCode`, `search`, `top`, `skip` | `/{applicationNo}` |
| `/api/v1/students` | `programmeCode`, `academicYearCode`, `blocked`, `search`, `top`, `skip` | `/{no}` |
| `/api/v1/students/all` | `programmeCode`, `academicYearCode`, `blocked`, `search` (every page; no `top`/`skip`) | — (count + `truncated` in `meta.page`) |
| `/api/v1/charges` | `programmeCode`, `semesterCode`, `stage`, `mandatory`, `top`, `skip` | `/{chargeCode}` |
| `/api/v1/invoice-links` | `studentNo`, `semesterCode`, `invoiceNo`, `chargeCode`, `credited`, `top`, `skip` | — (composite key) |
| `/api/v1/registrations` | `studentNo` | — |
| `/api/v1/registrations/units` | `registrationNo` | — |
| `/api/v1/dashboard/summary` | `academicYearCode` | — (counts, not records) |

An unknown query parameter is a `400`, not a silent no-op, so a typo cannot widen
a result. The `POST …/list` and `POST …/get` forms listed below are kept as
non-breaking **aliases**: they accept the same fields as a JSON body, reach the
same handler and build the same Business Central query, and
`src/tests/integration/get-reads.test.js` asserts exactly that for every module.

| Method | Path | Body | Roles | AL source |
| --- | --- | --- | --- | --- |
| GET | `/health` | — | public | — |
| GET | `/docs` | — | public | — |
| POST | `/api/v1/auth/login` | `{email, password}` | public | — |
| GET | `/api/v1/auth/me` | — | any | — |
| POST | `/api/v1/auth/logout` | — | any (revokes every token for the caller) | — |
| POST | `/api/v1/programmes/list` | filters, `top`, `skip` | staff | API page 50183 |
| POST | `/api/v1/programmes/get` | `{code}` | staff | API page 50183 |
| PATCH | `/api/v1/programmes/{code}` | editable programme fields | Registrar, Admin | API page 50183 |
| DELETE | `/api/v1/programmes/{code}` | — | Registrar, Admin | API page 50183 |
| POST | `/api/v1/academic-years/list` | `top`, `skip` | staff | API page 50184 |
| POST | `/api/v1/academic-years/get` | `{code}` | staff | API page 50184 |
| PATCH | `/api/v1/academic-years/{code}` | description, dates | Registrar, Admin | API page 50184 |
| DELETE | `/api/v1/academic-years/{code}` | — | Registrar, Admin | API page 50184 |
| POST | `/api/v1/semesters/list` | `{academicYearCode?, top, skip}` | staff | API page 50185 |
| POST | `/api/v1/semesters/get` | `{code}` | staff | API page 50185 |
| PATCH | `/api/v1/semesters/{code}` | description, academic year, dates | Registrar, Admin | API page 50185 |
| DELETE | `/api/v1/semesters/{code}` | — | Registrar, Admin | API page 50185 |
| POST | `/api/v1/units/list` | filters, `top`, `skip` | staff | API page 50186 |
| POST | `/api/v1/units/get` | `{code}` | staff | API page 50186 |
| PATCH | `/api/v1/units/{code}` | name, credit hours, blocked | Registrar, Admin | API page 50186 |
| DELETE | `/api/v1/units/{code}` | — | Registrar, Admin | API page 50186 |
| POST | `/api/v1/applications/list` | filters, `top`, `skip` | Admissions, HOD, Dean, Registrar, Admin | API page 50187 |
| POST | `/api/v1/applications/get` | `{applicationNo}` | Admissions, HOD, Dean, Registrar, Admin | API page 50187 |
| POST | `/api/v1/applications` | applicant fields | Admissions, Admin | `CreateApplication` |
| POST | `/api/v1/applications/submit` | `{applicationNo}` | Admissions, Admin | `SubmitApplication` |
| POST | `/api/v1/applications/hod-decision` | `{applicationNo, decision, comments?}` | HOD, Admin | `ApproveAsHOD` / `RejectAsHOD` |
| POST | `/api/v1/applications/dean-decision` | `{applicationNo, decision, comments?}` | Dean, Admin | `ApproveAsDean` / `RejectAsDean` |
| POST | `/api/v1/applications/student` | `{applicationNo}` | Admissions, Registrar, Admin | `StudentNoForApplication` |
| POST | `/api/v1/students/list` | filters, `top`, `skip` | Admissions, Registrar, Finance, Admin | API page 50188 |
| POST | `/api/v1/students/get` | `{no}` | Admissions, Registrar, Finance, Admin | API page 50188 |
| POST | `/api/v1/charges/list` | filters, `top`, `skip` | Finance, Registrar, Admin | API page 50191 |
| POST | `/api/v1/charges/get` | `{chargeCode}` | Finance, Registrar, Admin | API page 50191 |
| POST | `/api/v1/invoice-links/list` | filters, `top`, `skip` | Finance, Registrar, Admin | API page 50192 |
| POST | `/api/v1/registrations` | `{studentNo, semesterCode}` | Registrar, Admin | `CreateSemesterRegistration` |
| POST | `/api/v1/registrations/list` | `{studentNo}` | Registrar, Admissions, Finance, Admin | API page 50189 |
| POST | `/api/v1/registrations/units` | `{registrationNo, unitCode, stage}` | Registrar, Admin | `RegisterUnit` |
| POST | `/api/v1/registrations/units/list` | `{registrationNo}` | Registrar, Admissions, Finance, Admin | API page 50190 |
| POST | `/api/v1/registrations/commit` | `{registrationNo}` | Registrar, Admin | `CommitRegistration` |
| POST | `/api/v1/finance/invoices` | `{studentNo, semesterCode}` | Finance, Admin | `GenerateStudentInvoice` |
| POST | `/api/v1/finance/credit-memos` | `{studentNo, semesterCode, chargeCode}` | Finance, Admin | `CreateCreditMemo` |

List endpoints share one paging contract: `top`/`skip` in the body, `meta.page` out
(`hasMore` = a further page may exist; `truncated` = the `@odata.nextLink` safety
cap was hit). Unknown body properties and out-of-range values are rejected with 400
rather than silently ignored.

## Run

```bash
cd apis
npm install
cp .env.example .env          # then fill in BC + AUTH settings
printf '%s' "<a long passphrase>" | node scripts/create-user.js \
     --email registrar@chuka.ac.ke --name "Jane Doe" --role REGISTRAR --password-stdin
npm run dev                   # http://localhost:3001
npm test                      # 158 tests, no live BC needed
```

```bash
TOKEN=$(curl -s -X POST http://localhost:3001/api/v1/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"registrar@chuka.ac.ke","password":"<passphrase>"}' \
  | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>console.log(JSON.parse(d).data.accessToken))")

curl -s -H "authorization: Bearer $TOKEN" \
  "http://localhost:3001/api/v1/students?top=2"
```

## Business Central write operations

Academic master data (programmes, academic years, semesters and units) supports
create, update and delete through its writable API pages. Updates keep the URL
code immutable and send the OData `If-Match: *` header. Business Central remains
the system of record and enforces references and validation; deletion failures are
returned to the caller. Other state changes use one AL operation on codeunit
50122, never a direct table write or PATCH on a read-only API page. Their order is
enforced by AL, not by us:

```
create (Draft) → submit → HOD decision → Dean decision (admits + creates Customer)
create registration → register units… → commit
generate invoice → (a human posts it in BC) → credit memo if a unit is dropped
```

Two properties of the services are worth knowing when reading the code:

- **No invented state.** After an action succeeds the record is re-read, so the
  response shows what Business Central stored.
- **Honest partial failure.** The action and the read-back are separate calls. If
  the action committed and the read-back failed, the response is `200` with
  `meta.warnings[{code:'READ_BACK_FAILED'}]` — never a false failure that would
  invite a second approval.

There are no automatic retries on writes. AL's own guards make duplicates fail
rather than double-apply: status-gated approvals, one registration per student +
semester, duplicate unit checks, and the invoice-link primary key.

## Authentication

```bash
POST /api/v1/auth/login   { "email": "...", "password": "..." }
→ { accessToken, tokenType: "Bearer", expiresIn, user: { id, email, name, role } }
```

- scrypt password hashes (built-in `crypto`), HS256 JWT via `jose`, 60-minute
  lifetime, issuer/audience validated on every request.
- Identical `401` for wrong password, unknown email and disabled user
  (constant-time by construction), so account existence is not disclosed.
- Users and scrypt hashes live in Business Central `CHU Portal User` records;
  the API does not keep a local account store.
- `POST /api/v1/auth/password/reset` emails a generic, 20-minute reset link;
  `POST /api/v1/auth/password/reset/complete` accepts that link's token and a new
  password. Each link can be used once and password changes revoke existing sessions.
- A public application creates a pending Business Central Customer and a linked
  student account together; the applicant receives a one-time email link to set a
  password and can then sign in while the application is still being reviewed.
- Roles: `ADMISSIONS_OFFICER`, `HOD`, `DEAN`, `REGISTRAR`, `FINANCE`, `ADMIN`,
  `STUDENT`. A role in a request body is ignored — the token is the only authority.
- `AUTH_JWT_SECRET` is required in production; in development an absent value
  produces a per-process random secret (tokens die on restart, and the server warns).
- **Logout really revokes.** Every token carries `ver`, the account's revocation
  counter, and the API compares it against the stored record on each request. The
  counter is a property of the *account*, not the session, so logging out ends
  every token that user holds — other tabs and machines included. Disabling or
  deleting a user ends their tokens the same way. A password or role change made
  through the script bumps the counter too.

```bash
node scripts/create-user.js --list

# create: password from an env var, a pipe, or (least safely) --password
node scripts/create-user.js --email dean@chuka.ac.ke --name "Prof. Wanjiru" \
     --role DEAN --password-env CHUKA_DEAN_PASSWORD

# rotate a password or change a role in place — never a duplicate record
printf '%s' "$NEW_PASSWORD" | node scripts/create-user.js \
     --email dean@chuka.ac.ke --password-stdin --update
node scripts/create-user.js --email dean@chuka.ac.ke --role REGISTRAR --update
```

The script refuses to add an email that already exists, so re-running a
provisioning command cannot create a second administrator. `--update` edits the
record in place and preserves its id, timestamps and disabled state.

Still missing (Phase 8): login rate limiting, refresh tokens, and
student/lecturer self-service records (which need new AL read surfaces).

## Business Central authentication

Two modes, selected by `BC_AUTH_MODE`:

| Mode | How | Works against the current BC260 instance? |
| --- | --- | --- |
| `basic` | HTTP Basic with a BC web service access key | **No** — the instance answers only `WWW-Authenticate: Negotiate`, rejecting Basic before BC sees it |
| `ntlm` | Three-step NTLM handshake on Node `http`/`https` | **Yes**, with a valid Windows account: the handshake was verified live; only the (deliberately wrong) password was rejected |

The NTLM token is carried under the **`Negotiate`** scheme, which is why stock NTLM
libraries fail here and why `bc.ntlm.js` is hand-written over `@node-ntlm/core`.
Evidence and the handshake transcript: `docs/business-central-connection.md` §2.

## Business Central probe

Read-only connectivity and contract check — invokes no action, writes nothing:

```bash
node scripts/bc-probe.js
```

Reports configuration, **which authentication scheme the server offers**, the custom
API `$metadata` (are all 10 entity sets published?), company discovery (the real
`BC_COMPANY_ID`), one programmes read, and whether codeunit 50122 is published as a
web service.

## Configuration

| Variable | Purpose |
| --- | --- |
| `PORT`, `HOST` | HTTP port; bind address (default `127.0.0.1`) |
| `NODE_ENV` | `development` \| `test` \| `production` |
| `CORS_ORIGIN` | Allowed frontend origin(s), comma-separated |
| `LOG_LEVEL` | `error` \| `warn` \| `info` \| `debug` |
| `AUTH_JWT_SECRET` | 32+ chars; required in production |
| `AUTH_TOKEN_TTL_MINUTES`, `AUTH_ISSUER`, `AUTH_AUDIENCE` | Token settings |
| `AUTH_RESET_MAX_PER_HOUR` | Password recovery request/completion limit (default 5) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_APP_PASSWORD`, `SMTP_FROM` | Admission and password recovery email |
| `STUDENT_PORTAL_URL` | Student Portal base URL in recovery emails |
| `BC_BASE_URL` | BC web service root, e.g. `http://localhost:7048/BC260` |
| `BC_COMPANY_ID` | Company **GUID** — `/api/...` URLs |
| `BC_COMPANY_NAME` | Company **name** — `?company=` on action URLs |
| `BC_AUTH_MODE` | `basic` or `ntlm` |
| `BC_USERNAME`, `BC_ACCESS_KEY` | Web service access key mode |
| `BC_PASSWORD`, `BC_DOMAIN`, `BC_WORKSTATION` | Windows account mode |
| `BC_API_PUBLISHER` / `BC_API_GROUP` / `BC_API_VERSION` | `chukauniversity` / `admissions` / `v1.0` |
| `BC_ACTION_SERVICE` | Service name codeunit 50122 is published under |
| `BC_TIMEOUT_MS`, `BC_MAX_PAGES` | Request ceiling; `@odata.nextLink` page cap |

Why two company values: the AL extension exposes two URL families.

| Family | Example | Addressed by |
| --- | --- | --- |
| Custom API pages (50183–50192) | `{BC_BASE_URL}/api/chukauniversity/admissions/v1.0/companies({BC_COMPANY_ID})/programmes` | company GUID |
| Operations codeunit (50122) | `{BC_BASE_URL}/ODataV4/{BC_ACTION_SERVICE}_{Procedure}?company={BC_COMPANY_NAME}` | company name |

Both the codeunit (Web Services page) and the AL change adding `CreateApplication`
(codeunit 50122) must be deployed before writes will work.

## Layout

```
scripts/
  bc-probe.js            read-only connectivity/contract probe
  create-user.js         portal user provisioning (scrypt hashes)
src/
  app.js                 Express app factory; auth gate + route wiring
  server.js              listen + graceful shutdown
  config/                env validation, CORS policy
  docs/openapi.js        OpenAPI document + Swagger UI router
  integrations/
    business-central/     client, transport (basic/ntlm), urls, errors, pagination, resources/
    auth/portal-users.repository.js  Business Central portal account access
  middleware/            request id, logging, authenticate, authorize, validate, 404, errors
  modules/
    auth/                 login, password change and email-based password recovery
    academic/             programmes, academic-years, semesters, units
    admissions/           application reads + write operations
    students/  charges/
    registration/         semester registration, units, commit
    finance/              billing operations + invoice-links reads
    health/
  shared/                errors, responses, logger, roles, password, odata/mapping/page helpers
  tests/unit | integration | fixtures
docs/                    connection + authentication documents
```

Layer rules: routes declare paths, middleware and role gates; controllers translate
HTTP ⇄ service calls and read only `req.validated` / `req.user`; services orchestrate
and call resources; mappers translate BC JSON ⇄ the contract and refuse to invent
values AL guarantees. Only `bc.client.js` and `resources/*` know BC exists.

## Docs

- `docs/business-central-connection.md` — both URL families, verified auth findings,
  config, error table, retries, missing AL capabilities
- `docs/authentication.md` — portal identity model, role matrix, operating rules
- `docs/business-central-soap-urls.md` — how the `/WS/` service URLs map onto the
  ODataV4 actions the API calls, with live evidence and a ready SOAP envelope

## Error contract

```json
{ "success": false, "error": { "code": "FORBIDDEN", "message": "…", "requestId": "…" } }
```

| Situation | API response |
| --- | --- |
| Missing/invalid/expired token | 401 `UNAUTHENTICATED` |
| Token role not allowed | 403 `FORBIDDEN` |
| Invalid input | 400 `VALIDATION_ERROR` with field details |
| BC business rule (e.g. payment threshold) | 400 `VALIDATION_ERROR`, AL message preserved |
| Our BC credential rejected | **502** `BC_AUTH_FAILED` (never a client 401) |
| No NTLM challenge offered | **502** `BC_AUTH_HANDSHAKE_FAILED` |
| BC web service not published | **502** `BC_OPERATION_NOT_FOUND` |
| Missing record | 404 `NOT_FOUND` |
| Wrong workflow state | 409 `CONFLICT` |
| BC rate limit / upstream failure | 503 `BC_*` |
| BC timeout | 504 `BC_TIMEOUT` |

5xx bodies carry an authored, client-safe message; the raw BC text stays in the
server log with the request id.

## Testing

```bash
npm test              # 158 tests, no live BC or domain controller needed
npm run test:unit
npm run test:integration
```

The client takes an injected transport/`fetchImpl` and the app takes an injectable
identity store, so auth headers, the NTLM handshake sequence, pagination, error
mapping, timeouts, role gates, partial-failure handling and "no secrets in the log"
are all verified without Business Central. Integration tests boot the real app on an
ephemeral port and drive it over HTTP.

## Next step

Deploy the AL change (codeunit 50122 + `CreateApplication`), publish codeunit 50122
as a web service, supply valid Windows credentials, then run the probe and exercise
one read and one write against the real company.
