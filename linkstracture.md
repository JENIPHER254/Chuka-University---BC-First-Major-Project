# Link structure — how a frontend request reaches Business Central

One scenario, followed step by step: **a Registrar saves a student's semester
registration**. Every other module (programmes, applications, students, finance,
users, auth, dashboard) walks the same chain — only the route, the resource and
the BC URL family change. The reference table in §4 maps each of them.

The whole point of the structure: **`apis/.env` is the only place Business
Central exists as an address.** Nothing in the browser knows BC's URL, and no
module contains a hardcoded BC URL; they all get a URL builder built from those
variables.

---

## 1. The chain at a glance

```
Browser / student portal
   │  fetch POST /api/v1/registrations
   │  Authorization: Bearer <JWT>            ← BC credentials never reach here
   ▼
Express app (apis/src/app.js)
   │  requestId → CORS → JSON body → authenticate → requirePasswordChangeCompleted
   ▼
registration.routes.js
   │  authorize(REGISTRAR, ADMIN) → validateRequest(zod body)
   ▼
registration.controller.js   ── shapes the HTTP response only
   ▼
registration.service.js      ── the business sequence: create → units → commit
   ▼
bc.client.postAction()       ── ONE client per process (created in app.js)
   ├── bc.urls.js            ── builds the URL from config.bc
   └── bc.transport.js       ── picks basic or NTLM auth
          ▼
Business Central ODataV4 / custom API  (http://localhost:7048/BC260)
```

---

## 2. Step by step: "create a semester registration"

### Step 1 — Configuration is read once, at boot

`apis/.env`:

```
BC_BASE_URL=http://localhost:7048/BC260
BC_COMPANY_ID=84b8d720-…          # GUID, for custom API pages
BC_COMPANY_NAME="CRONUS Chuka University"   # name, for OData actions
BC_AUTH_MODE=ntlm
BC_USERNAME=DESKTOP-7JCNS1T\JENNY
BC_PASSWORD=…
BC_ACTION_SERVICE=ChukaAdmissionsManagement
BC_PORTAL_SERVICE=ChukaAdmissionsManagement
```

`config/env.js` validates these with zod and freezes them into `config.bc`
(lines 164–202), including `config.bc.configured`. If a required value is
missing, the app still boots — requests then answer `503 BC_NOT_CONFIGURED` and
name the missing variable.

### Step 2 — The browser calls the API only

`frontend/lib/api/endpoints.ts`:

```ts
await request('/api/v1/registrations', {
  method: 'POST',
  body: { studentNo: 'ADM-000001', semesterCode: 'SEM1-2026' },
})
```

The base URL is `NEXT_PUBLIC_API_BASE_URL` (dev fallback `http://localhost:3001`),
the token comes from `lib/api/session.ts`. The browser never sees a BC URL, a BC
username or a password.

### Step 3 — `app.js` mounts the module

```js
const bc = createBcClient({ bc: config.bc, logger });   // one per process
app.use(`${API_PREFIX}/registrations`, createRegistrationRouter({ bc }));
```

`createBcClient` holds the transport (NTLM handshake state) and the URL builder.
Building it once per process is what lets NTLM reuse its authenticated socket.

### Step 4 — Middleware decides "may this request proceed at all?"

`requestId` → `cors` → `express.json` → `authenticate` (verifies the JWT) →
`requirePasswordChangeCompleted` → `authorize(REGISTRAR, ADMIN)` →
`validateRequest({ body: createRegistrationBodySchema })`, which rejects unknown
keys (`strictObject`) and length violations with `400 VALIDATION_ERROR` before
any BC call is made.

### Step 5 — Controller → service

`registration.controller.js` calls
`service.createSemesterRegistration({ studentNo, semesterCode })`. The controller
does no BC work; the service does no HTTP work.

### Step 6 — Service calls BC through the client

```js
const registrationNo = (
  await bc.postAction('CreateSemesterRegistration', { studentNo, semesterCode })
).value;
```

### Step 7 — The URL is built from `.env`

`bc.urls.js → actionUrlFor(service, procedure)`:

```
{BC_BASE_URL}/ODataV4/{BC_ACTION_SERVICE}_{procedure}?company={BC_COMPANY_NAME}
        │                  │                              │
        │                  └ ChukaAdmissionsManagement    └ URL-encoded company name
        └ http://localhost:7048/BC260
```

resulting in the real request:

```
POST http://localhost:7048/BC260/ODataV4/ChukaAdmissionsManagement_CreateSemesterRegistration?company=CRONUS%20Chuka%20University
```

### Step 8 — Transport authenticates

`bc.transport.js` reads `BC_AUTH_MODE=ntlm` and delegates to `bc.ntlm.js`, which
performs the three-step handshake against the same URL:

```
GET/POST (no auth)                  → 401 WWW-Authenticate: Negotiate
POST Authorization: Negotiate <T1>  → 401 WWW-Authenticate: Negotiate <T2>
POST Authorization: Negotiate <T3>  → 200 + body
```

The body is re-sent on the authenticated attempt — safe because a 401 is emitted
before BC executes the AL procedure.

### Step 9 — AL runs the procedure

ODataV4 action `ChukaAdmissionsManagement_CreateSemesterRegistration` is codeunit
50122's `[ServiceEnabled]` procedure, which delegates to codeunit 50121
(`CHUKA Registration Management`) — the code that actually creates the record and
enforces number series, Open status and the payment threshold:

```al
procedure CreateSemesterRegistration(StudentNo: Code[20]; SemesterCode: Code[10]): Code[20]
var RegMgt: Codeunit "CHUKA Registration Management";
begin
    exit(RegMgt.CreateSemesterRegistration(StudentNo, SemesterCode));
end;
```

### Step 10 — BC answers, the client unwraps it

BC returns `200 { "@odata.context": …, "value": "CHU-REG-000123" }`.
`bc.client.postActionFor()` reduces that to `{ status, value }`; a non-2xx is
translated by `bc.errors.js` into `CONFLICT`, `NOT_FOUND`, `BC_UNAVAILABLE`, etc.

### Step 11 — Read back what AL stored

The service never echoes the request. It reads the created record over the
**other** URL family — the custom API pages, scoped by company **GUID**:

```
GET {BC_BASE_URL}/api/chukauniversity/admissions/v1.0/companies({BC_COMPANY_ID})/semesterRegistrations('CHU-REG-000123')
```

`registration.resource.js` supplies that read (`bc.getOne`), and
`registration.mapper.js` converts BC field names to the API's JSON contract. If
the read-back fails, the response carries `meta.warnings[READ_BACK_FAILED]`
instead of pretending the operation failed.

### Step 12 — Response to the browser

```
201 Created
{ "success": true, "message": "Semester registration created successfully",
  "data": { "registrationNo": "CHU-REG-000123", "registration": { … } } }
```

Adding units and committing are the same chain with a different procedure:
`POST .../ODataV4/ChukaAdmissionsManagement_RegisterUnit` and
`…_CommitRegistration`. Each is its own AL transaction; the API does not wrap them
in one, and does not pre-check the payment threshold because only AL can answer
that correctly.

---

## 3. The two BC surfaces, and why the frontend sees neither

| | Custom API pages | ODataV4 actions |
| --- | --- | --- |
| Used for | listing/reading records | business operations (`[ServiceEnabled]` procedures) |
| URL | `{BC_BASE_URL}/api/chukauniversity/admissions/v1.0/companies({BC_COMPANY_ID})/{entitySet}` | `{BC_BASE_URL}/ODataV4/{BC_ACTION_SERVICE}_{procedure}?company={BC_COMPANY_NAME}` |
| Scoped by | company **GUID** (`BC_COMPANY_ID`) | company **name** (`BC_COMPANY_NAME`) |
| Built in | `bc.urls.js → apiPageUrl()` | `bc.urls.js → actionUrlFor()` |
| Client method | `getOne` / `getAll` / `create` / `update` / `deleteOne` | `postAction` / `postActionFor` |

Both travel through the same client and the same transport, so authentication,
timeouts, error mapping and pagination are written once.

---

## 4. The same chain, every module

| API route (`/api/v1/…`) | Module | Resource | BC surface it calls |
| --- | --- | --- | --- |
| `/auth/login` | `modules/auth` | `integrations/auth/portal-users.repository` | action `{portalService}_GetPasswordHash`, `_TouchLastLogin` |
| `/auth/me`, `/users` | `modules/users` | `resources/portal-users.resource` | `portalUsers` entity set + `_CreatePortalUser`, `_UpdatePortalUser`, `_SetPasswordCredential`, `_BumpTokenVersion` |
| `/programmes`, `/academic-years`, `/semesters`, `/units` | `modules/academic` | `resources/academic.resource`, `resources/programmes.resource` | entity sets (`programmes`, `academicYears`, `semesters`, `units`); POST/PATCH/DELETE on the four academic master-data sets |
| `/applications` | `modules/admissions` | `resources/applications.resource` | `studentApplications` entity set |
| `/applications/:no/*` (approve, admit, reject…) | `modules/admissions` | `resources/applications.resource` | actions `_ApproveAsHOD`, `_ApproveAsDean`, `_AdmitApplication`, `_IssueAdmissionLetter`, … |
| `/public/applications` (no auth) | `modules/admissions` | `resources/applications.resource` | action `_CreatePublicApplication` |
| `/students`, `/students/me` | `modules/students` | `resources/students.resource`, `customers.resource` | `students` entity set + standard `api/v2.0 customers` |
| `/registrations`, `/registrations/units`, `/registrations/commit` | `modules/registration` | `resources/registration.resource` | actions `_CreateSemesterRegistration`, `_RegisterUnit`, `_CommitRegistration`; entity sets `semesterRegistrations`, `unitRegistrations` |
| `/charges`, `/finance` (billing), `/invoice-links`, `/cash-receipt-journals` | `modules/charges`, `modules/finance` | `resources/finance.resource` | entity sets `studentCharges`, `invoiceLinks`, `cashReceiptJournals`; actions `_GenerateStudentInvoice`, `_CreateCreditMemo` |
| `/dashboard/summary` | `modules/dashboard` | reads several resources | counts assembled from the entity sets above |

Rule of thumb when adding a module: **route → controller → service → resource →
`bc.*`**. A module that imports `bc.client.js` directly, or builds a URL itself,
is a bug — it bypasses the single place configuration is applied.

---

## 5. Where a failure shows up

| Symptom | Cause | Where to look |
| --- | --- | --- |
| `503 BC_NOT_CONFIGURED` | a `BC_*` variable is empty | `config.bc.missing` lists them |
| `404 NOT_FOUND … segment 'X_proc'` | `BC_ACTION_SERVICE` / `BC_PORTAL_SERVICE` does not match the published web service name | BC Web Services page; must equal the **Name** column, case included |
| `401 UNAUTHENTICATED` from `/api/v1/…` | missing/expired JWT — not a BC problem | `lib/api/session.ts` |
| `401` from BC during the handshake | wrong `BC_USERNAME` / `BC_PASSWORD`, or `BC_DOMAIN` conflicting with a `DOMAIN\user` prefix | `bc.ntlm.js` logs each of the three steps |
| `502 BC_UNAVAILABLE` / `504 BC_TIMEOUT` | BC service stopped, or a call slower than `BC_TIMEOUT_MS` | BC service instance on port 7048 |
| `409 CONFLICT` on create | duplicate key in BC | the record already exists |
| `200` with `meta.warnings[READ_BACK_FAILED]` | action succeeded, follow-up read failed | re-fetch the record |

Config changes are only read at boot: after editing `apis/.env`, restart the API
(`touch src/server.js` under `node --watch`).

---

See also: [`apis/docs/business-central-connection.md`](apis/docs/business-central-connection.md)
(the two URL families and authentication), and
[`apis/docs/business-central-soap-urls.md`](apis/docs/business-central-soap-urls.md)
(how the supplied `/WS/` SOAP URLs map onto these ODataV4 actions).
