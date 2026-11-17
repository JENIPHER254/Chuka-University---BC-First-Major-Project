# Student portal accounts

When a student account is created, what creates it, when it becomes usable, and
what the login details actually are.

Two facts frame everything below:

- A portal account is **not** a Business Central user. It is a row in the custom
  table **50176 `CHU Portal User`**, used only by the Node portal. BC's own users,
  Windows/Entra authentication and permission sets are untouched.
- Creating an account and being able to sign in are **different events**. The
  account exists from the moment the public application is accepted, but
  `Active = false` until the Vice-Chancellor signs the admission letter. Sign-in
  fails — with the same generic 401 as a wrong password — for the whole interval.

---

## 1. The two ways an account is created

| | Applicant self-registration | Administrator-created account |
| --- | --- | --- |
| Trigger | `POST /api/v1/public/applications` (anonymous student application form) | `POST /api/v1/users` (ADMIN only) |
| When | Immediately after the application and Customer are created in BC | Whenever an administrator adds a portal user |
| Who gets one | Every public applicant, under the email on the application | Any role, including `STUDENT` |
| Initial state | `Active = false`, no password hash (sign-in works once a password is set) | `Active = true` (unless sent as `false`), temporary password set |
| How the password is chosen | The applicant follows a one-time email link and chooses it | Administrator issues `12345678` out of band; user must change it at first login |
| Email sent | Yes — password **setup** link (20 minutes) | No email at all |

Staff-entered applications (`POST /api/v1/applications`, Admissions Officer) do
**not** create a portal account. That path only creates an AL application record;
an account is added separately through user management if one is wanted.

---

## 2. Path A — the public applicant

### 2.1 Where in the request it happens

```
POST /api/v1/public/applications
  └─ public-applications.service.js  apply()
       ├─ 1. duplicate check against AL applications (email / national ID, per academic year)
       ├─ 2. bc.postAction('CreatePublicApplication', { payloadJson })
       │       └─ AL 50122 → CreateFromJson + CreateApplicantCustomer   (one BC transaction)
       │          returns JSON { applicationNo, customerNo }
       ├─ 3. userRepository.create({ role: 'STUDENT', active: false, customerNo, ... })
       │       └─ AL 50122 CreatePortalUser  (returns the account GUID)
       │          └─ BC 50176 CHU Portal User row, Active = false, Password Hash = ''
       ├─ 4. passwordService.sendSetupLink(account)
       │       └─ signed 20-minute JWT + SMTP email to the application address
       └─ 5. respond 201 with applicationNo, account { created, setupEmailSent }, warnings
```

The account is therefore created **at application time, before any approval**,
and it is linked to the Customer that AL created for the application
(`Customer No.` on the portal-user row). This is deliberate: the applicant needs
a portal identity to track the application, so a pending applicant is allowed to
sign in once they have chosen a password. The `Active` flag stays `false` until
the admission letter is signed. `STUDENT` is the only role allowed to sign in
while inactive; an inactive staff account is still refused.

### 2.2 Duplicate and failure handling

The account step never rolls back the BC application. If it fails, the response
is still a success for the application, plus a warning:

| Situation | Result |
| --- | --- |
| Email has no account | New `STUDENT` account (inactive until the letter is signed), linked to the new Customer; setup email sent |
| Email already has a `STUDENT` account with no hash | Existing account linked to the new Customer; setup email sent |
| Email already linked to a different Customer | No change; `ACCOUNT_ALREADY_LINKED` warning |
| Email belongs to a non-student account | No account; `ACCOUNT_EMAIL_IN_USE` warning |
| BC account creation or email delivery fails | Application stands; `ACCOUNT_SETUP_INCOMPLETE` warning tells the applicant to use Forgot password or contact admissions |

### 2.3 Activation

Sign-in does not wait for activation: a pending student who has set a password can
sign in and see the portal. The `Active` flag is what the admission workflow raises
at the end, and it controls the account's lifecycle rather than sign-in access.
Nothing before the admission-letter signature activates the account:

| Stage | AL operation | Portal account |
| --- | --- | --- |
| Dean approves | `ApproveAsDean` → `AdmitApplication` | unchanged — still inactive |
| Registrar issues letter | `IssueAdmissionLetter` | unchanged — still inactive |
| VC signs letter | `SignAdmissionLetter` | Node sets `Active = true` after AL succeeds |

In `signAdmissionLetter` the Node service looks the account up by the
application's email and patches it active. If that patch fails, the signature
stands and the API returns `STUDENT_ACCOUNT_NOT_ACTIVATED`; the student can still
use the setup/reset flow once an administrator activates the account manually.
The signed-admission notification email links to the login page but **never**
contains a password or token.

---

## 3. Path B — an administrator creates the account

`POST /api/v1/users` (ADMIN only), `users.service.js create()`:

1. `CreatePortalUser` on AL codeunit 50122 — creates the row. This procedure
   **accepts no password**; the hash is explicitly left empty, so an account can
   never be born with a known default credential inside BC.
2. `SetPasswordCredential` on the same codeunit — stores the Node-generated
   scrypt hash of the shared temporary password:
   `TEMPORARY_PASSWORD = '12345678'` (`src/shared/auth/temporary-password.js`).
3. Nothing is emailed and the password is never returned by the API. The
   administrator passes the **email address + `12345678`** to the user out of band.

At first sign-in:

- `auth.service.js` sees that the supplied password equals `TEMPORARY_PASSWORD`
  and issues a token with `mustChangePassword: true`.
- `requirePasswordChangeCompleted` then rejects every protected route with
  `403 PASSWORD_CHANGE_REQUIRED` until `POST /api/v1/auth/password/change`
  succeeds. The new token is issued without the flag, and the password-change
  write bumps the token version, ending any other session.

The temporary password is one of the values the change flow refuses, and the
minimum length is 12, so an account cannot drift back to it.

---

## 4. What the login details look like

### 4.1 Identifier

There is no username. The login identifier is the **email address**:

- stored lowercase (AL `NormalizeEmail`, also enforced by the table triggers) and
  truncated to 80 characters;
- unique — it is the API page key and the lookup key for every account action;
- the JWT `sub` is the account GUID (`Id`), not the email, so changing the email
  does not change the identity;
- the same value must be sent to `POST /api/v1/auth/login` as `email`.

Example sign-in body:

```json
{ "email": "jane.doe@example.com", "password": "correct horse battery staple" }
```

### 4.2 Password

| Rule | Value |
| --- | --- |
| Minimum length | 12 characters |
| Must not equal | the account email, or `12345678` |
| Hashing | scrypt, performed in Node; stored as `scrypt$N$r$p$saltBase64$keyBase64` |
| Where verified | Node (`shared/auth/password.js`), never in AL |
| Where stored | BC table 50176 `Password Hash` (Text[2048]), excluded from the API page |
| Readable by | only `GetPasswordHash` on codeunit 50122, granted by permission set 50162 `CHU Portal API` |

The applicant's setup email contains no password. It contains a link of the form:

```
{PORTAL_LOGIN_URL}/reset-password#token=<signed JWT>
```

- The token lives **20 minutes**, is single-use, and is carried in the URL
  fragment so it is not sent to the web server in the request line.
- It is an HS256 JWT with `purpose: "password-setup"`, the account email, the
  account GUID as `sub`, and `ver` = the account's current token version.
- Completing it requires the account to still be inactive, `STUDENT`, and to have
  no stored hash — so a setup link cannot be used to overwrite an existing
  password.
- The same endpoint (`POST /api/v1/auth/password/reset/complete`) is used by the
  Forgot-password flow, which sends `purpose: "password-reset"` instead when the
  account already has a credential.

After a successful setup or reset, `SetPasswordCredential` bumps the token
version, which invalidates every other reset link and access token for the
account.

### 4.3 What the user is told

| Account type | The user receives | First sign-in |
| --- | --- | --- |
| Public applicant | Email: "Set up your Chuka University Student Portal account" with the setup link | Only after the VC signs the admission letter; uses the password they chose |
| Administrator-created | Nothing by email; the administrator tells them the email address and `12345678` | Immediately, but forced to change the password before anything else |

---

## 5. Object and function reference

### AL (Business Central)

| Object | Procedure / field | Role in the account |
| --- | --- | --- |
| Codeunit 50122 `CHUKA Admissions Management` | `CreatePublicApplication` | Draft application + pending Customer in one transaction |
| Codeunit 50122 | `CreatePortalUser(PayloadJson): Text` | Creates table 50176 row; returns GUID; accepts no password |
| Codeunit 50122 | `SetPasswordCredential(Email, PasswordHash)` | Stores a scrypt hash only; bumps token version |
| Codeunit 50122 | `GetPasswordHash(Email): Text` | Only read of credential material; `''` when absent |
| Codeunit 50122 | `UpdatePortalUser(CurrentEmail, PayloadJson)` | Profile changes; bumps token version on role/active change |
| Codeunit 50122 | `BumpTokenVersion(Email): Integer` | Logout / forced revocation |
| Codeunit 50122 | `TouchLastLogin(Email)` | Best-effort last-login stamp |
| Codeunit 50122 | `SignAdmissionLetter(ApplicationNo)` | Last AL gate before the Node layer activates the account |
| Table 50176 `CHU Portal User` | `Email`, `Password Hash`, `Active`, `Customer No.`, `Token Version` | The account record |
| API page 50179 `portalUsers` | — | Read-only account surface; never exposes the hash |
| Permission set 50162 `CHU Portal API` | — | Grants the non-interactive service account these actions |

### Node (API layer)

| File | Function | Role |
| --- | --- | --- |
| `src/modules/admissions/public-applications.service.js` | `apply()` | Orchestrates application → account → setup email |
| `src/modules/admissions/application-actions.service.js` | `createPublicApplicant()` | Calls `CreatePublicApplication` and validates its JSON result |
| `src/modules/admissions/application-actions.service.js` | `signAdmissionLetter()` | Activates the linked account after the signature |
| `src/integrations/business-central/resources/portal-users.resource.js` | `create()` / `setPassword()` / `getPasswordHash()` | AL codeunit actions on the portal service |
| `src/modules/users/users.service.js` | `create()` | Admin path: create account + temporary password |
| `src/modules/auth/password.service.js` | `sendSetupLink()` / `completeReset()` / `change()` | Setup and reset tokens, password policy |
| `src/modules/auth/auth.service.js` | `login()` | BC account read, scrypt verification, `mustChangePassword` |
| `src/shared/auth/temporary-password.js` | `TEMPORARY_PASSWORD` | The single definition of `12345678` |

---

## 6. Lifecycle at a glance

```
public application submitted (POST /api/v1/public/applications)
   │  AL CreatePublicApplication → application + Customer (Not Admitted)
   │  AL CreatePortalUser       → portal account, Active = false, no hash
   │  setup email                → 20-minute link, applicant chooses password
   ▼
account exists, cannot sign in
   │
   │  fee → submit → HOD → Dean (Customer becomes Pending Admission)
   │  Registrar issues letter → Admitted
   ▼
VC signs letter (POST /api/v1/applications/sign-letter)
   │  AL SignAdmissionLetter
   │  Node UpdatePortalUser { active: true }
   ▼
account active → sign in with email + chosen password
```

Administrator-created accounts skip the whole application timeline: they are
active immediately and start with `12345678`, which must be changed at first
login.

---

## 7. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `401 Invalid email or password` before admission | Account exists but `Active = false` | Expected; activation happens when the VC signs the letter |
| `403 PASSWORD_CHANGE_REQUIRED` | Signed in with the temporary password | Complete `POST /api/v1/auth/password/change` |
| Setup link says invalid/expired | Older than 20 minutes, already used, or superseded by a token-version bump | Use Forgot password to request a fresh link |
| Applicant never received the setup email | SMTP not configured (`MAIL_*` / `PORTAL_LOGIN_URL`) or delivery failed | Configure SMTP; the applicant can use Forgot password, which re-sends a setup link while the account is inactive with no hash |
| `ACCOUNT_SETUP_INCOMPLETE` in the registration response | BC account creation or mail delivery failed after the application succeeded | Retry via Forgot password or have an administrator create/link the account |
| `ACCOUNT_EMAIL_IN_USE` | The email belongs to a staff account | Admissions must link the student login manually |
| Student signed in but sees no student record | Account not linked to a Customer (`customerNo` empty) | Registrar must link the account to the admission number/Customer |

The account values are always read from Business Central; there is no local
account store and no fallback that could authenticate against stale data.
