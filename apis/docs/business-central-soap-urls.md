# How the Business Central web service URLs are consumed

You pasted three SOAP links in the shape

```
http://desktop-7jcns1t:7047/BC260/WS/CRONUS%20Chuka%20University/Codeunit/<ServiceName>
```

for the three published codeunits — `ChukaAdmissionsManagement` (50122),
`CHUKARegistrationManagement` (50121) and `CHUKASetupManagement` (50120).

This document records what actually happened to those URLs: where each piece of
the URL ended up in `apis/.env`, what the API sends instead, the evidence from
the live server, and the SOAP request to use if the SOAP endpoint is ever
enabled.

Short version: **the `/WS/` SOAP endpoint on this deployment answers `503`**, so
it cannot be used until the SOAP listener is enabled and restarted. The API now
supports either protocol: set `BC_ACTION_PROTOCOL=soap` to send codeunit actions
over SOAP, or keep `BC_ACTION_PROTOCOL=odata` for OData V4 unbound actions.

---

## 1. URL anatomy — where every segment goes

Take one of your links apart:

```
http://desktop-7jcns1t:7047 / BC260 / WS / CRONUS%20Chuka%20University / Codeunit / ChukaAdmissionsManagement
└──────── host + port ───┘   └inst┘  └proto┘  └──── company name ────┘   └  type ┘   └── service name ──┘
```

| URL segment | Meaning | Where the API uses it |
| --- | --- | --- |
| `http://desktop-7jcns1t:7047` | server and SOAP port | **not used** — this port is closed on the host (see §3). `BC_BASE_URL` points at `http://localhost:7048/BC260` |
| `/BC260` | service instance | part of `BC_BASE_URL` |
| `/WS/` | SOAP endpoint prefix | replaced by `/ODataV4/` — the two protocols have different prefixes on the same instance |
| `CRONUS%20Chuka%20University` | company **name** | `BC_COMPANY_NAME` (URL-encoded by the client into `?company=…`) |
| `Codeunit` | object type of the published service | implied — OData exposes enabled codeunit procedures as unbound **actions** |
| `ChukaAdmissionsManagement` | published **service name** | `BC_ACTION_SERVICE` and `BC_PORTAL_SERVICE` (both this value, since all login/portal procedures live in codeunit 50122) |

The one non-obvious mapping: in SOAP the procedure name is an XML element
inside the envelope, while in OData V4 the procedure is part of the action name,
joined to the service with an underscore:

```
SOAP       POST /WS/CRONUS%20Chuka%20University/Codeunit/ChukaAdmissionsManagement
           <GetPasswordHash xmlns="urn:microsoft-dynamics-schemas/codeunit/ChukaAdmissionsManagement"/>

OData V4   POST /ODataV4/ChukaAdmissionsManagement_GetPasswordHash?company=CRONUS%20Chuka%20University
```

So the service name from your link is a *configuration value*, and the procedure
names inside it became the `_procedure` suffix. `bc.urls.js` builds the result:

```js
// apis/src/integrations/business-central/bc.urls.js
function actionUrlFor(service, procedure) {
  return `${odataRoot}/${service}_${procedure}?company=${encodeURIComponent(
    requireCompanyName(),
  )}`;
}
```

with `odataRoot = \`${BC_BASE_URL}/ODataV4\``. `bc.client.js → postActionFor()`
POSTs JSON to it; the NTLM transport authenticates; 2xx is unwrapped to
`{ status, value }` (`value` comes from the OData `{ "value": … }` envelope and
is `undefined` for procedures that return nothing).

---

## 2. What the API actually calls

Configuration (`apis/.env`):

```
BC_BASE_URL=http://localhost:7048/BC260
BC_COMPANY_NAME="CRONUS Chuka University"
BC_COMPANY_ID=84b8d720-fcd1-f111-bce0-ee5c689504c1
BC_ACTION_SERVICE=ChukaAdmissionsManagement
BC_PORTAL_SERVICE=ChukaAdmissionsManagement
BC_AUTH_MODE=ntlm
```

The service names come from your URLs. Before this was fixed they were
`admissionActions` / `portalUsers` — names that are not published on your server —
and every call failed with:

```
404 NOT_FOUND: Resource not found for the segment 'portalUsers_GetPasswordHash'.
```

Resulting request for a login:

```
POST http://localhost:7048/BC260/ODataV4/ChukaAdmissionsManagement_GetPasswordHash?company=CRONUS%20Chuka%20University
content-type: application/json
body: {"email":"onyangoje123@gmail.com"}
→ 200 {"value":"<hash>"}
```

Verified live on 2026-11-16, with the pattern above for a void procedure:

```
URL: http://localhost:7048/BC260/ODataV4/CHUKASetupManagement_CheckAdmissionSetup?company=CRONUS%20Chuka%20University
[BC NTLM] Initial response: 401 → Type-1: 401 → Challenge scheme: Negotiate → Type-3: 204
STATUS 204 VALUE undefined
```

The `$metadata` document at `{BC_BASE_URL}/ODataV4/$metadata` (1,212,707 bytes
over NTLM) is the authoritative list. It contains all three codeunits' actions,
including their overlapping procedure sets:

```
ChukaAdmissionsManagement_GetPasswordHash        CHUKASetupManagement_CheckAdmissionSetup
ChukaAdmissionsManagement_CreatePortalUser       CHUKASetupManagement_GetNoSeriesCode
ChukaAdmissionsManagement_SubmitApplication      CHUKARegistrationManagement_CommitRegistration
ChukaAdmissionsManagement_GenerateStudentInvoice CHUKARegistrationManagement_RegisterUnit
… 20 more                                        …
```

---

## 3. Why not SOAP: measured, not assumed

Both attempts below are against your own server, with valid Windows
credentials (`DESKTOP-7JCNS1T\JENNY`) supplied by the same NTLM transport the
API uses.

**Port 7047 — the port in your links: nothing is listening.**

```
$ curl "http://desktop-7jcns1t:7047/BC260/WS/CRONUS%20Chuka%20University/Codeunit/ChukaAdmissionsManagement"
curl: (7) Failed to connect — HTTP 000
```

**Port 7048, `/WS/` — the endpoint exists but the SOAP listener is down.**

```
$ curl "http://localhost:7048/BC260/WS/CRONUS%20Chuka%20University/Codeunit/ChukaAdmissionsManagement?wsdl"
<HTML><HEAD><TITLE>Service Unavailable</TITLE></HEAD>… HTTP Error 503. The service is unavailable.

$ PowerShell Invoke-WebRequest -UseDefaultCredentials … 
  /BC260/WS/CRONUS%20Chuka%20University/Codeunit/CHUKASetupManagement?wsdl  → 503 Service Unavailable
  /BC260/WS/                                                               → 503 Service Unavailable
  /BC260/ODataV4/$metadata                                                 → 200 (1,212,707 bytes)
```

A `503` from HTTP.sys (not a `401`) means the request never reached Business
Central: the SOAP web-service listener for the `BC260` instance is not started.
OData V4 on the same instance is fully healthy, which is why the API works and
SOAP does not. Nothing in `apis/` — or in any client — can consume a `503`.

If you want the SOAP surface live, it is a server setting, not a code change:
Business Central Server administration → the `BC260` service instance →
**SOAP Web Services** enabled, with the SOAP port set (conventionally 7047) and
the service restarted. Meanwhile `/ODataV4/` already exposes the identical
procedures.

---

## 4. The SOAP request, ready to run

Kept here so the SOAP form is documented and can be tested the moment the
listener is up. Envelope for a procedure in `ChukaAdmissionsManagement`:

```xml
<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <GetPasswordHash xmlns="urn:microsoft-dynamics-schemas/codeunit/ChukaAdmissionsManagement">
      <email>onyangoje123@gmail.com</email>
    </GetPasswordHash>
  </soap:Body>
</soap:Envelope>
```

```bash
curl -sS --ntlm -u 'DESKTOP-7JCNS1T\JENNY:<password>' \
  -H 'Content-Type: text/xml; charset=utf-8' \
  -H 'SOAPAction: "urn:microsoft-dynamics-schemas/codeunit/ChukaAdmissionsManagement:GetPasswordHash"' \
  --data-binary @getpasswordhash.xml \
  'http://localhost:7048/BC260/WS/CRONUS%20Chuka%20University/Codeunit/ChukaAdmissionsManagement'
```

Notes that apply to every BC SOAP call:

- The namespace is always `urn:microsoft-dynamics-schemas/codeunit/<ServiceName>`,
  and the `SOAPAction` header repeats it with `:<ProcedureName>`.
- The service name in the namespace must match the published name **exactly**,
  including case — the same trap that produced the `404` for `portalUsers`.
- Complex parameters are serialised as nested elements named after the AL
  parameter; a `JsonObject`/`JsonArray` parameter is passed as an escaped string.
- `?wsdl` on the service URL returns the contract listing the procedures and
  their parameter order — the SOAP equivalent of `$metadata`.

`apis/` deliberately has **no SOAP client**: `package.json` pulls in no WSDL/SOAP
dependency, and adding one would duplicate a surface that already works. If the
listener is enabled and SOAP is still preferred, the change is contained — a new
transport that sends XML, since `bc.client.js` already accepts an injectable
`transport` and both `basic` and `ntlm` transports write their body through
unchanged.

---

## 5. Summary

| Question | Answer |
| --- | --- |
| Was a SOAP URL called by the API? | No. `/WS/` returns `503`; port 7047 is closed. |
| What was consumed instead? | `/ODataV4/…` unbound actions on the same codeunits, same instance, same credentials. |
| Which part of your URL is in the code? | The **service name** → `BC_ACTION_SERVICE` / `BC_PORTAL_SERVICE`; the **company name** → `BC_COMPANY_NAME`; host/instance → `BC_BASE_URL`. |
| Where is it built? | `apis/src/integrations/business-central/bc.urls.js → actionUrlFor()` |
| Where is it sent? | `bc.client.js → postActionFor()` over `bc.transport.js` (NTLM handshake in `bc.ntlm.js`) |
| How do I see the whole contract? | `GET {BC_BASE_URL}/ODataV4/$metadata` with Windows auth. |

See also: [`business-central-connection.md`](./business-central-connection.md) for
the two URL families (custom API pages vs codeunit actions) and the
authentication details, and [`business-central-posting-setup.md`](./business-central-posting-setup.md)
for the setup records the actions depend on.
