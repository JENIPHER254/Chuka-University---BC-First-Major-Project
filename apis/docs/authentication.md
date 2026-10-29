# Authentication and authorization

Two identities are involved, and they are deliberately separate:

| | Identity | Direction | Implementation |
| --- | --- | --- | --- |
| **Service identity** | BC web service access key (`basic`) or Windows account (`ntlm`) | Node.js → BC260 | `bc.transport.js` + `bc.auth.js` / `bc.ntlm.js` |
| **Portal identity** | Email + password → short-lived JWT | React → Node.js | `modules/auth`, `middleware/authenticate.js`, `middleware/authorize.js` |

The API holds the Business Central credentials. The browser never sees them and
never talks to Business Central.

---

## 1. Portal sign-in (implemented)

```
POST /api/v1/auth/login   { email, password }  → { accessToken, tokenType, expiresIn, user }
GET  /api/v1/auth/me      Bearer <token>       → { id, email, name, role }
```

- **Passwords**: scrypt (`N=16384, r=8, p=1`, per-password salt, 64-byte key) via
  Node's built-in `crypto` — no native dependency. Stored as
  `scrypt$N$r$p$salt$key`, so parameters travel with the hash and can be raised
  later without invalidating users. Verification is `timingSafeEqual`.
- **Tokens**: HS256 JWT (`jose`), `sub`/`role`/`name`/`email` claims, issuer and
  audience validated, default 60-minute lifetime (`AUTH_TOKEN_TTL_MINUTES`).
- **No account enumeration**: an unknown email still costs one scrypt
  verification (against a decoy hash), and every failure — wrong password, unknown
  email, disabled user — returns the same `401 Invalid email or password`.
- **Users** live in `.auth/users.json` (git-ignored), created with
  `node scripts/create-user.js`. The store re-reads on mtime change, so a new user
  works without restarting the API. A malformed file authenticates nobody and logs
  an error; it never crashes the server.
- **No rate limiting yet.** Login is the one endpoint where an attacker can spend
  server CPU deliberately (one scrypt per attempt). Phase 8 adds throttling; until
  then, do not expose the API beyond a trusted network.

### Why local credentials rather than Entra ID

`docs/authentication.md` previously proposed two models. **Option B (local
credentials + JWT)** is what is implemented, because it needs no tenant, no app
registration and no Microsoft licensing, and it works offline on campus.

It is reversible: only `auth.service.js#verifyToken` and the login path change if
the university later adopts Entra ID — every route, role gate and controller stays
as it is. Note that this is the API's **only** persistence, and it holds identity
data only, never a copy of any Business Central record.

---

## 2. Roles

Roles are named after the AL permission sets so there is one vocabulary.

| API role | AL permission set | Can do |
| --- | --- | --- |
| `ADMISSIONS_OFFICER` | 50169 CHU ADM OFFICER | read applications/students, create and submit applications |
| `HOD` | 50170 CHU HOD | read applications, record the HOD decision |
| `DEAN` | 50171 CHU DEAN | read applications, record the Dean decision (which admits) |
| `REGISTRAR` | 50172 CHU REGISTRAR | read students/charges/billing, create registrations, register units, commit |
| `FINANCE` | 50173 CHU FINANCE | read students/charges/billing, generate invoices, create credit memos |
| `ADMIN` | 50174 CHU ADMIN | every operation above |
| `STUDENT` | *(none exists in AL)* | authenticated only; no endpoint grants it anything yet |

Student self-service is still a gap on **both** sides: AL has no student permission
set and no "my records" read surface, so `STUDENT` is a recognised role that no
route currently accepts. Lecturer is likewise absent.

### Enforced matrix

| Endpoint | Roles |
| --- | --- |
| Academic reads (programmes, years, semesters, units) | all staff roles |
| `GET /applications`, `GET /applications/{no}` | Admissions Officer, HOD, Dean, Registrar, Admin |
| `POST /applications` (create), `POST …/submit` | Admissions Officer, Admin |
| `POST …/hod-decision` | HOD, Admin |
| `POST …/dean-decision` | Dean, Admin |
| `GET …/student` (admission number) | Admissions Officer, Registrar, Admin |
| `GET /students` | Admissions Officer, Registrar, Finance, Admin |
| `GET /charges`, `GET /invoice-links` | Finance, Registrar, Admin |
| `POST /registrations`, `…/units`, `…/commit` | Registrar, Admin |
| `POST /finance/invoices`, `/finance/credit-memos` | Finance, Admin |

Three properties worth stating explicitly:

1. **The stage of an approval is fixed by the route, not the body.** A HOD cannot
   post `stage: "dean"`; the Dean endpoint is the only path to `ApproveAsDean`.
2. **A role in a request body is ignored.** `req.user.role` comes from the signed
   token; the test suite asserts that an HOD token claiming `ADMIN` in the body
   still gets 403.
3. **A Node role check is not a substitute for AL.** The BC service account's
   permission sets and AL business rules still apply. A misconfigured API role
   cannot, for example, push an application past the fee gate.

---

## 3. Configuration

| Variable | Meaning |
| --- | --- |
| `AUTH_JWT_SECRET` | 32+ characters. **Required in production**; in development an absent value means a random per-process secret (tokens die on restart, and the server warns). |
| `AUTH_TOKEN_TTL_MINUTES` | Token lifetime (default 60) |
| `AUTH_ISSUER`, `AUTH_AUDIENCE` | JWT claims validated on every request |
| `AUTH_USERS_FILE` | Identity file path (default `apis/.auth/users.json`) |

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Create a user:

```bash
node scripts/create-user.js --email registrar@chuka.ac.ke --name "Jane Doe" \
     --role REGISTRAR --password '<a long passphrase>'
node scripts/create-user.js --list
```

A password is stored only as a hash and cannot be read back. To revoke access, set
`"active": false` on the entry — login then fails even though the row remains, which
keeps the audit trail.

### Email and password recovery

**This API sends no email.** There is no SMTP configuration, no OTP generation, no
OTP storage and no email-based reset — and none of it exists in AL or Business
Central either. Neither side may grow one without the other being revisited: a reset
flow that cannot verify the owner of an address is an account-takeover surface.

What replaces it today:

- A new account starts with the temporary password in
  `src/shared/auth/temporary-password.js` and is restricted to `/password/change`
  until it is replaced.
- An existing account's credential is set by an administrator with
  `node scripts/set-portal-password.js --email <email> --password-stdin`. The script
  writes a scrypt hash through AL codeunit 50161; the password itself never reaches
  Business Central.

---

## 4. Operating rules

- `HOST` defaults to `127.0.0.1`. Even with authentication in place, keep it loopback
  until TLS is in front of the API; bearer tokens over plain HTTP are readable by
  anyone on the path. Set `HOST=0.0.0.0` only behind HTTPS.
- Never log tokens or passwords. The logger redacts any key matching
  `pass|secret|token|authorization|accesskey|credential|cookie`, and request bodies
  are never logged.
- Do not forward a portal user's token or credentials to Business Central. The API
  uses its own service identity for every upstream call.
- Access tokens are short-lived and are not refreshed yet: a `401` means sign in
  again. Refresh tokens are a Phase 8 item.

---

## 5. What is still missing

1. **Rate limiting / lockout** on `POST /auth/login` (Phase 8).
2. **Token revocation** — a role change takes effect at the next login, not
   immediately, because the role is carried in the token.
3. **Refresh tokens** and httpOnly cookie transport (currently the frontend must
   hold the bearer token in memory).
4. **Student and Lecturer access**, which needs new AL read surfaces first.
