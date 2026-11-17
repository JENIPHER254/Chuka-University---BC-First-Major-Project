# Business Central connection

How the Node.js layer talks to Business Central 260 on-prem, what has been
verified, and what still has to be decided.

Extension under integration: `ChukaUniversityAdmissionsRegistration` 1.0.0.1,
publisher `ChukaUniversity`, IDs 50100–50199, target platform 26.0, AL runtime 15.2.

---

## 1. There are two URL families

This is the single most important thing to know about this integration. The AL
extension exposes two different kinds of surface, with **different base paths and
different company identifiers**.

| | Custom API pages (50183–50192) | Operations codeunit (50122) |
| --- | --- | --- |
| What | Read entities + 5 writable master-data sets | 12 `[ServiceEnabled]` procedures |
| Route | `/api/{publisher}/{group}/{version}/companies({id})/{entitySet}` | `/ODataV4/{serviceName}_{procedure}?company={name}` |
| Built from | `chukauniversity` / `admissions` / `v1.0` | `BC_ACTION_SERVICE` / `BC_PORTAL_SERVICE` (published here as `ChukaAdmissionsManagement`) |
| Company scoped by | **GUID** (`BC_COMPANY_ID`) | **name** (`BC_COMPANY_NAME`) |
| Registration needed | none — API pages ship with the extension | yes: Web Services page, Object Type `Code Unit`, ID `50122` |
| Written code | `bc.urls.js → apiPageUrl()` | `bc.urls.js → actionUrl()` |
| HTTP method | `GET`; `POST` on 5 writable sets; `PATCH`/`DELETE` on the 4 academic master-data sets | `POST` (OData V4 unbound actions) |

Examples:

```
GET  {BC_BASE_URL}/api/chukauniversity/admissions/v1.0/companies(1111…)/programmes?$top=50&$orderby=code
GET  {BC_BASE_URL}/api/chukauniversity/admissions/v1.0/companies(1111…)/studentApplications('APP-0001')
POST {BC_BASE_URL}/ODataV4/admissionActions_ApproveAsDean?company=Chuka%20University
     { "applicationNo": "APP-0001", "comments": "Approved" }
```

For how the supplied SOAP `/WS/` URLs map onto these routes — and why SOAP itself
is not used here — see [`business-central-soap-urls.md`](./business-central-soap-urls.md).

Microsoft's documentation for OData V4 unbound actions confirms the
`{serviceName}_{procedure}?company={company}` form and that a procedure with a
return value still answers `POST` with `{ "@odata.context": …, "value": … }`.

`actions are POST even when they return a value` matters for the client: four
operations return identifiers (`StudentNoForApplication`,
`CreateSemesterRegistration`, `GenerateStudentInvoice`, `CreateCreditMemo`) and
seven return nothing (HTTP 204, empty body). `bc.client.postAction()` returns
`{ status, value }` and `value` is `undefined` for the void ones.

---

## 2. Authentication — verified status

**Verified on 2026-10-28 against `http://localhost:7048/BC260`:**

```
$ curl -i "http://localhost:7048/BC260/ODataV4/\$metadata"
HTTP/1.1 401 Unauthorized
Server: Microsoft-HTTPAPI/2.0
WWW-Authenticate: Negotiate
```

The same 401/Negotiate challenge is returned for the custom API path, for the
standard `/api/v2.0/companies`, and even when Basic credentials are sent. HTTP.sys
answers before Business Central sees the request, which means:

- the server instance **is reachable** (the URL, instance name and port are right);
- the web service listener is configured for **Windows authentication**;
- **Web Service Access Keys / HTTP Basic are not enabled on this instance.**

`AL/.vscode/launch.json` agrees: `"authentication": "Windows"`.

### NTLM: what actually works here (verified step by step)

A stock NTLM client also fails against this server — measured, not assumed:

```
GET  (no auth)                          → 401 WWW-Authenticate: Negotiate
GET  Authorization: NTLM <type1>        → 401 WWW-Authenticate: Negotiate     (scheme ignored)
GET  Authorization: Negotiate <type1>   → 401 WWW-Authenticate: Negotiate <type2>   ✔
GET  Authorization: Negotiate <type3>   → 200 (valid credentials) / 401 (invalid)
```

Because the server only advertises `Negotiate`, libraries that hard-code the
`NTLM` scheme (`httpntlm`, `@node-ntlm/httpreq`, `node-client-ntlm`) abort with
*"www-authenticate not found on response of second request"*. Carrying the NTLMSSP
token under the `Negotiate` scheme is the difference, and it is why
`bc.ntlm.js` is hand-written on top of `@node-ntlm/core` (which bundles its own
MD4 — Node 24 ships OpenSSL 3, where `crypto.createHash('md4')` throws
`digital envelope routines::unsupported`, which breaks the classic libraries).

Verified end to end on 2026-10-28 against the live instance with deliberately wrong
credentials: the three-step handshake completes (a Type-2 message is received and a
well-formed Type-3 is produced), and only the password is rejected. **Successful
authentication has not been demonstrated, because no valid Windows credentials were
available.**

### The two supported modes

| Mode | Client | Credentials | Status |
| --- | --- | --- | --- |
| `basic` | `bc.auth.js` (fetch + `Authorization: Basic`) | BC web service access key | implemented, tested; **rejected by this instance** until its credential type changes |
| `ntlm` | `bc.ntlm.js` (http/https + 3-step handshake) | Windows domain or local account | implemented, tested; **handshake verified live**, awaiting real credentials |

Both are selected by `BC_AUTH_MODE`; `bc.transport.js` is the only place that
chooses. Nothing else in the codebase knows how authentication works.

NTLM is connection-oriented, so the transport keeps one keep-alive socket per
protocol (`maxSockets: 1`) and re-sends the request body during the handshake —
safe because HTTP 401 is emitted before Business Central processes the request, so
an unauthenticated attempt can never execute an AL action twice.

### What the implementation guarantees

- The credential material is derived once per process and never appears in logs,
  error messages or `describe()`.
- `config.bc.configured` is `false` until URL, company id, company name and the
  mode's credentials are present; endpoints then answer `503 BC_NOT_CONFIGURED`
  (listing exactly what is missing) instead of a misleading `401`.
- Timeouts are enforced per request in both transports (`504 BC_TIMEOUT`).
- No code path disables TLS verification. When the connection moves to HTTPS, the
  certificate must be trusted by the Node process (or via `NODE_EXTRA_CA_CERTS`).

---

## 3. Configuration

| Variable | Meaning |
| --- | --- |
| `BC_BASE_URL` | Web service root of the instance, e.g. `http://localhost:7048/BC260` (**verified reachable**) |
| `BC_COMPANY_ID` | Company GUID — used by `/api/...` URLs. Discover via `GET …/api/chukauniversity/admissions/v1.0/companies` |
| `BC_COMPANY_NAME` | Company name — used by `?company=` on action URLs |
| `BC_AUTH_MODE` | `basic` (web service access key) or `ntlm` (Windows account) |
| `BC_USERNAME` | BC / Windows user the credentials belong to |
| `BC_ACCESS_KEY` | Web service access key — `basic` mode |
| `BC_PASSWORD`, `BC_DOMAIN`, `BC_WORKSTATION` | Windows account — `ntlm` mode |
| `BC_API_PUBLISHER`, `BC_API_GROUP`, `BC_API_VERSION` | `chukauniversity` / `admissions` / `v1.0` — from the AL API pages |
| `BC_ACTION_SERVICE` | Service name of codeunit 50122 on the Web Services page |
| `BC_TIMEOUT_MS`, `BC_MAX_PAGES` | Per-request ceiling and `@odata.nextLink` page cap |

Nothing else in the codebase reads `process.env`; `config/env.js` validates at
boot, freezes the result, and throws once with every problem listed.

---

## 4. Verified AL surface

Ten API pages, all under `companies({companyId})`:

| Entity set | Key | BC writes allowed |
| --- | --- | --- |
| `programmes` | `code` | **yes** — insert/modify/delete |
| `academicYears` | `code` | **yes** |
| `semesters` | `code` | **yes** |
| `units` | `code` | **yes** |
| `studentCharges` | `chargeCode` | **yes** |
| `studentApplications` | `applicationNo` | no — `InsertAllowed/ModifyAllowed/DeleteAllowed = false` |
| `students` | `no` | no |
| `semesterRegistrations` | `registrationNo` | no |
| `unitRegistrations` | `registrationNo` + `lineNo` | no |
| `invoiceLinks` | `studentNo` + `chargeCode` + `semesterCode` + `invoiceNo` | no |

Two practical consequences:

1. Business records are **read-only through the API pages**, so every state change
   goes through the 12 codeunit operations. That is deliberate AL design: a raw
   OData write would bypass the sequencing and fee/threshold rules.
2. The `invoiceLinks` page used to spell the field `semestereCode`; page 50192 now
   exposes `semesterCode`. The mapper reads either spelling, so the Node layer keeps
   working against an instance that still runs the older extension.

Seventeen operations in codeunit 50122 (all delegating to the dedicated codeunits, so
validation lives in exactly one place):

`CreateApplication`, `CreatePublicApplication`, `SubmitApplication`,
`ConfirmApplicationPayment`, `IssueAdmissionLetter`, `SignAdmissionLetter`,
`ApproveAsHOD`, `RejectAsHOD`, `ApproveAsDean`, `RejectAsDean`,
`StudentNoForApplication`, `CustomerNoForApplication`,
`CreateSemesterRegistration`, `RegisterUnit`, `CommitRegistration`,
`GenerateStudentInvoice`, `CreateCreditMemo`.

Public registration calls `CreatePublicApplication`, which creates the Draft
application and pending Customer in the same AL transaction. The Node API then
creates a Student portal account and emails a one-time password setup link; once
the password is set the student can sign in while the application is reviewed. Assign the non-interactive BC
service account the `CHU Portal API` permission set (50162). It includes the
minimum custom-table and setup permissions required by this operation and is not
included in staff or Student role permission sets.

`AL/docs/api-catalog.md` lists their parameters, return values and failure modes.

---

## 5. Client responsibilities

| Concern | Where | Behaviour |
| --- | --- | --- |
| URL building | `bc.urls.js` | both families, key quoting (`'O''Brien'`), named composite keys, OData query encoding |
| Auth header | `bc.auth.js` | one strategy, header built once, never logged |
| Timeout | `bc.transport.js` | per-call ceiling in both transports (`AbortSignal.timeout` / socket timeout) → `504 BC_TIMEOUT` |
| Pagination | `bc.pagination.js` | follows `@odata.nextLink` to `BC_MAX_PAGES`, then reports `truncated` |
| Response shape | `bc.client.js` | non-JSON or missing `value` array → `502 BC_INVALID_RESPONSE` |
| Errors | `bc.errors.js` | see the table below |
| Logging | `bc.client.js` | method, path (no query), status, duration, correlation id |

Error translation:

| BC | API | Why |
| --- | --- | --- |
| 400 + AL message | 400 `VALIDATION_ERROR`, message kept | e.g. "payment threshold not met (40% paid, 50% required)" is user-meaningful |
| 401 / 403 | **502** `BC_AUTH_FAILED` | our service credential is wrong; telling the browser to log in would be a lie |
| 404 API page | 404 `NOT_FOUND` | record does not exist |
| 404 action | **502** `BC_OPERATION_NOT_FOUND` | web service not published / service name wrong |
| 409 / 412 / 428 | 409 `CONFLICT` | concurrent edit, stale ETag |
| 429 | 503 `BC_RATE_LIMITED` | back off and retry |
| 5xx | 503 `BC_UPSTREAM_ERROR` | upstream failure; detail stays in the log |
| transport/timeout | 503 `BC_UNREACHABLE` / 504 `BC_TIMEOUT` | |

---

## 6. Retries and concurrency

- **No automatic retries yet.** They are added in Phase 8, for **GET only**.
  Retrying `postAction` could approve an application or generate an invoice twice.
- Natural duplicate protection already exists in AL, so the API layer does not
  keep its own idempotency store:
  - `SubmitApplication` requires status Draft;
  - `ApproveAsHOD` requires Submitted, `ApproveAsDean` requires HOD Approved;
  - one registration per student + semester; `RegisterUnit` rejects duplicates;
  - `CHU Invoice Link` primary key (student, charge, semester, invoice) blocks
    duplicate billing.
- Where BC offers nothing (master-data `POST` on the five writable API pages), a
  double submit creates two rows. Phase 6 will add `If-Match`/ETag handling for
  updates and document the create-side limitation rather than pretend it is atomic.
- Multi-step workflows (e.g. Dean approval → read back student number) are **not**
  atomic. The approval is one AL transaction; the follow-up reads are separate
  calls and their failure is reported as "succeeded, details unavailable".

---

## 7. Open items

1. **Valid Windows credentials for the service account.** `BC_AUTH_MODE=ntlm` is
   implemented and its handshake verified against the live instance, but no
   successful authentication has been demonstrated: a domain (or local) Windows
   account that Business Central accepts is still needed. Set `BC_USERNAME`
   (`DOMAIN\user` or `user`), `BC_PASSWORD` and, if the account is domain-joined,
   `BC_DOMAIN`. For NTLM, a `DOMAIN\user` username is split into the separate
   username and domain fields required by the NTLM library; if both the username
   prefix and `BC_DOMAIN` are set, they must match.
2. **`BC_COMPANY_ID` / `BC_COMPANY_NAME`** — unknown until an authenticated
   `GET …/companies` succeeds; the probe prints the list and marks the configured id.
3. **Publisher 50122 as a web service** (`admissionActions` or another name) — needed
   before any write endpoint can be built.
4. **Effective permissions of the service user.** Assign the `CHU Portal API`
   permission set (50162) to the non-interactive service account. Staff role
   permission sets (50169–50175) are not substitutes for this integration set;
   missing service-account rights surface as 401/403 at runtime.

If the instance is later switched to `NavUserPassword`, `BC_AUTH_MODE=basic` with a
web service access key becomes usable with no code change — that mode is already
implemented and tested.

Run `node scripts/bc-probe.js` after configuring `.env` — it checks all of the
above read-only and prints exactly what the instance exposes.

---

## 8. Missing AL capabilities (not worked around in Node)

| Missing | Consequence |
| --- | --- |
| No update-application operation; `studentApplications` read-only | `PATCH /admissions/:applicationNo` cannot be built. `CreateApplication` (codeunit 50122 `CreateFromJson`) covers creation only, and no direct table write will be attempted. |
| No setup entity | no `GET /setup` endpoint |
| No `programmeUnits` entity | cannot list units offered by programme + stage |
| `CalcQualifyingPaymentPercent` not `[ServiceEnabled]` | no registration-eligibility pre-check endpoint (enforcement still happens inside `RegisterUnit`/`CommitRegistration`) |
| `CancelRegistration` not exposed | no cancel endpoint |
| Reports 50156–50160 not web services | no admission-letter/document endpoint |
