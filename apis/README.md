# Chuka University — API layer

Node.js/Express integration layer between the React portal and the existing
Business Central AL extension (`../AL`, publisher `ChukaUniversity`, IDs
50100–50199). Business Central stays the system of record: this service performs
request validation, authentication and orchestration, and **every** business rule
is re-enforced inside AL.

```
React frontend (:3000) → this API (:3001) → BC260 HTTP APIs + AL operations → BC records
```

## Status

| Phase | Delivered |
| --- | --- |
| 2 — Foundation | ✅ validated config, Express app, `/health`, request ids, structured logging, error envelope, CORS, graceful shutdown |
| 3 — BC connection | ✅ client, two auth transports, URL builders, error mapping, pagination, read-only probe. **Handshake verified live; successful BC authentication still needs valid Windows credentials.** |
| 4–5 — Reads | ✅ programmes, academic years, semesters, units, applications, students, charges, invoice links |
| 6 — Writes | ✅ application create/submit, HOD and Dean decisions, semester registration, unit registration, commit, invoice generation, credit memo |
| 7 — Auth | ✅ email+password → JWT, per-route role gates, user provisioning script |
| later | refresh tokens, login rate limiting, registration reads for the portal, retries — Phase 8+ |

**No endpoint has returned real Business Central data yet.** Reads and writes are
verified against a mocked BC via an injected `fetch`; the only live interaction is
the consumer of `docs/business-central-connection.md` §2. Portal authentication,
role enforcement and login are verified live end to end.

## Endpoints

`/health` and `/docs` are public. **Everything under `/api/v1` except
`/auth/login` requires `Authorization: Bearer <token>`.**

| Method | Path | Roles | AL source |
| --- | --- | --- | --- |
| GET | `/health` | public | — |
| GET | `/docs` | public | — |
| POST | `/api/v1/auth/login` | public | — |
| GET | `/api/v1/auth/me` | any | — |
| GET | `/api/v1/programmes`, `/programmes/{code}` | staff | API page 50183 |
| GET | `/api/v1/academic-years`, `/{code}` | staff | API page 50184 |
| GET | `/api/v1/semesters`, `/{code}` | staff | API page 50185 |
| GET | `/api/v1/units`, `/{code}` | staff | API page 50186 |
| GET | `/api/v1/applications`, `/{applicationNo}` | Admissions, HOD, Dean, Registrar, Admin | API page 50187 |
| POST | `/api/v1/applications` | Admissions, Admin | `CreateApplication` |
| POST | `/api/v1/applications/{no}/submit` | Admissions, Admin | `SubmitApplication` |
| POST | `/api/v1/applications/{no}/hod-decision` | HOD, Admin | `ApproveAsHOD` / `RejectAsHOD` |
| POST | `/api/v1/applications/{no}/dean-decision` | Dean, Admin | `ApproveAsDean` / `RejectAsDean` |
| GET | `/api/v1/applications/{no}/student` | Admissions, Registrar, Admin | `StudentNoForApplication` |
| GET | `/api/v1/students`, `/{no}` | Admissions, Registrar, Finance, Admin | API page 50188 |
| GET | `/api/v1/charges`, `/{chargeCode}` | Finance, Registrar, Admin | API page 50191 |
| GET | `/api/v1/invoice-links` | Finance, Registrar, Admin | API page 50192 |
| POST | `/api/v1/registrations` | Registrar, Admin | `CreateSemesterRegistration` |
| POST | `/api/v1/registrations/{no}/units` | Registrar, Admin | `RegisterUnit` |
| GET | `/api/v1/registrations/{no}/units` | Registrar, Admissions, Finance, Admin | API page 50190 |
| POST | `/api/v1/registrations/{no}/commit` | Registrar, Admin | `CommitRegistration` |
| GET | `/api/v1/registrations/student/{no}` | Registrar, Admissions, Finance, Admin | API page 50189 |
| POST | `/api/v1/finance/invoices` | Finance, Admin | `GenerateStudentInvoice` |
| POST | `/api/v1/finance/credit-memos` | Finance, Admin | `CreateCreditMemo` |

List endpoints share one paging contract: `top`/`skip` in, `meta.page` out
(`hasMore` = a further page may exist; `truncated` = the `@odata.nextLink` safety
cap was hit). Unknown or out-of-range parameters are rejected with 400 rather than
silently ignored.

## Run

```bash
cd apis
npm install
cp .env.example .env          # then fill in BC + AUTH settings
node scripts/create-user.js --email registrar@chuka.ac.ke --name "Jane Doe" \
     --role REGISTRAR --password '<a long passphrase>'
npm run dev                   # http://localhost:3001
npm test                      # 132 tests, no live BC needed
```

```bash
TOKEN=$(curl -s -X POST http://localhost:3001/api/v1/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"registrar@chuka.ac.ke","password":"<passphrase>"}' \
  | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>console.log(JSON.parse(d).data.accessToken))")

curl -s -H "authorization: Bearer $TOKEN" "http://localhost:3001/api/v1/students?top=2"
```

## Write operations

Every state change is one AL operation on codeunit 50193 — never a table write, and
never a PATCH on a read-only API page. Order is enforced by AL, not by us:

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
- Users live in `.auth/users.json` (git-ignored, created by the script below); the
  store reloads on change, so no restart is needed to add a user.
- Roles: `ADMISSIONS_OFFICER`, `HOD`, `DEAN`, `REGISTRAR`, `FINANCE`, `ADMIN`,
  `STUDENT`. A role in a request body is ignored — the token is the only authority.
- `AUTH_JWT_SECRET` is required in production; in development an absent value
  produces a per-process random secret (tokens die on restart, and the server warns).

```bash
node scripts/create-user.js --list
node scripts/create-user.js --email dean@chuka.ac.ke --name "Prof. Wanjiru" \
     --role DEAN --password '<passphrase>'
```

Still missing (Phase 8): login rate limiting, refresh tokens, token revocation on
role change, and student/lecturer access (which needs new AL read surfaces).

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
`BC_COMPANY_ID`), one programmes read, and whether codeunit 50193 is published as a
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
| `AUTH_USERS_FILE` | Identity file (default `apis/.auth/users.json`) |
| `BC_BASE_URL` | BC web service root, e.g. `http://localhost:7048/BC260` |
| `BC_COMPANY_ID` | Company **GUID** — `/api/...` URLs |
| `BC_COMPANY_NAME` | Company **name** — `?company=` on action URLs |
| `BC_AUTH_MODE` | `basic` or `ntlm` |
| `BC_USERNAME`, `BC_ACCESS_KEY` | Web service access key mode |
| `BC_PASSWORD`, `BC_DOMAIN`, `BC_WORKSTATION` | Windows account mode |
| `BC_API_PUBLISHER` / `BC_API_GROUP` / `BC_API_VERSION` | `chukauniversity` / `admissions` / `v1.0` |
| `BC_ACTION_SERVICE` | Service name codeunit 50193 is published under |
| `BC_TIMEOUT_MS`, `BC_MAX_PAGES` | Request ceiling; `@odata.nextLink` page cap |

Why two company values: the AL extension exposes two URL families.

| Family | Example | Addressed by |
| --- | --- | --- |
| Custom API pages (50183–50192) | `{BC_BASE_URL}/api/chukauniversity/admissions/v1.0/companies({BC_COMPANY_ID})/programmes` | company GUID |
| Operations codeunit (50193) | `{BC_BASE_URL}/ODataV4/{BC_ACTION_SERVICE}_{Procedure}?company={BC_COMPANY_NAME}` | company name |

Both the codeunit (Web Services page) and the AL change adding `CreateApplication`
(codeunit 50194) must be deployed before writes will work.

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
    auth/users.store.js   identity file reader
  middleware/            request id, logging, authenticate, authorize, validate, 404, errors
  modules/
    auth/                 login + me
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
npm test              # 132 tests, no live BC or domain controller needed
npm run test:unit
npm run test:integration
```

The client takes an injected transport/`fetchImpl` and the app takes an injectable
identity store, so auth headers, the NTLM handshake sequence, pagination, error
mapping, timeouts, role gates, partial-failure handling and "no secrets in the log"
are all verified without Business Central. Integration tests boot the real app on an
ephemeral port and drive it over HTTP.

## Next step

Deploy the AL change (codeunit 50194 + `CreateApplication`), publish codeunit 50193
as a web service, supply valid Windows credentials, then run the probe and exercise
one read and one write against the real company.
