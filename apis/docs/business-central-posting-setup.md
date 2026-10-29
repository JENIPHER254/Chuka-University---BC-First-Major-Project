# Business Central posting setup — what must exist before the first posting

Measured against the live instance on **28 October 2026**:

| | |
| --- | --- |
| Server | `http://localhost:7048/BC260` (Windows authentication only) |
| Company | **CRONUS Chuka University** |
| Company GUID | `84b8d720-fcd1-f111-bce0-ee5c689504c1` |
| Currency | `KE` |
| Fiscal year start | 2027-01-01 |
| Chart of accounts | 98 accounts (university-specific) |
| Customers / vendors / items | 0 / 0 / 0 |
| Bank accounts | 0 |
| Payment methods | 1 (`PAYPAL`) |
| Payment terms | 0 |
| Posted sales invoices | 0 |
| G/L entries | 0 |

The chart of accounts exists; **nothing that posting depends on does**. This page is the
checklist of what is missing, why each item blocks a posting, and how to prove it is fixed.

---

## 1. Why nothing can post today

A posting attempt against the live company failed at the first validation:

```
POST /api/v2.0/companies(84b8d720-…)/customers   → 200   (CUST-000001 created)
POST /api/v2.0/companies(84b8d720-…)/salesInvoices
  { "customerId": …, "postingDate": "2026-11-02" }
→ 400 Application_FieldValidationException
  "Customer Posting Group must have a value in Customer: No.=CUST-000001.
   It cannot be zero or empty."
```

The customer was created without a posting group because **Sales & Receivables Setup has no
default Customer Posting Group**. The AL codeunit `GenerateStudentInvoice` (50148) creates the
sales header and lines the same way and relies on the same setup defaults, so it would fail at
the same point. (The probe customer was deleted afterwards; the company still has 0 customers.)

---

## 2. Required configuration

Create these in the company the API points at, in this order. "Blocks" says what fails
without it.

| # | Setup | Where | Blocks |
| --- | --- | --- | --- |
| 1 | **General Business Posting Groups** (e.g. `STUDENT`, `VENDOR-KE`, `GENERAL`) | Financial Management → Posting Groups | Every posting ("posting setup does not exist") |
| 2 | **General Product Posting Groups** (e.g. `TUITION`, `FEES`, `SERVICES`, `VAT-16`) | Posting Groups | Every sales/purchase line |
| 3 | **General Posting Setup** rows for each business × product combination, mapping to the accounts in §3 | Posting Groups | Every posting |
| 4 | **VAT Business + VAT Product Posting Groups**, and **VAT Posting Setup** mapping to accounts 2035 (output) / 1035 (input) | Posting Groups | Any line with a VAT product group — the AL extension copies `VAT Prod. Posting Group` from `CHU Charge`, so a charge with a VAT group posts only when this exists |
| 5 | **Customer Posting Group** (e.g. `KE-STUDENT`) with **Receivables = 1060 Student Accounts Receivable** | Customers → Posting Groups | Customer creation with a posting group; invoice posting |
| 6 | **Customer Posting Group default** on **Sales & Receivables Setup** | Sales & Receivables Setup | Invoice generation: the customer arrives with an empty posting group and posting stops (this is the failure measured above) |
| 7 | **Vendor Posting Group** with **Payables = 2030 Accounts Payable** + default on **Purchases & Payables Setup** | Vendors → Posting Groups | Every vendor invoice/payment |
| 8 | **Bank Account cards** — at least one per real collection channel (e.g. `MAIN` → 1040 Bank – Main Operations, `FEES` → 1050 Bank – Fees Collection, `CASH` → 1030 Cash on Hand) with a **Bank Posting Group** | Bank Accounts | Receipts: the payment journal has no balancing account without a bank account |
| 9 | **Payment Methods** — `CASH`, `MPESA`, `BANK`, `CHEQUE`, each mapped to its balancing account through the **Bank Account / Payment Method** relationship | Payment Methods | Choosing how a student paid; the AL receipt flow and any journal line |
| 10 | **Payment Terms** (e.g. `30D`, `DUE-NOW`) + default on Sales & Receivables Setup | Payment Terms | Invoice due dates |
| 11 | **No. Series** for invoices/credit memos (`CUST` already exists and is **not** manual — BC assigns customer numbers, so callers must not send one) | No. Series | Document numbering |
| 12 | **University Setup (CHU)**: default posting groups, application fee account, default upfront payment %. The `CHUAPP`/`CHUADM`/`CHUREG` number series are created by the extension itself (or by the **Create Default Number Series** action on that page) | `CHU University Setup` page | `GenerateStudentInvoice` defaults and the payment-threshold rule. Missing fields abort as `University Setup is incomplete: …`, which the API returns as 503 `BC_SETUP_INCOMPLETE` |

---

## 3. Accounts that should appear in General Posting Setup

Numbers taken from the live chart of accounts. Map each posting group to the account that
matches its purpose — do not reuse one account for different transaction types.

| Purpose | Account | Description |
| --- | --- | --- |
| Student receivables (Customer Posting Group) | 1060 | Student Accounts Receivable |
| Trade payables (Vendor Posting Group) | 2030 | Accounts Payable |
| Tuition income | 4030 | Tuition Fee Revenue |
| Application fee income | 4040 | Application Fee Revenue |
| Registration fee income | 4050 | Registration Fee Revenue |
| Examination fee income | 4060 | Examination Fee Revenue |
| Accommodation income | 4070 | Accommodation Revenue |
| Other student fee income | 4080 | Other Student Fee Revenue |
| Fees received in advance (liability) | 2040 | Student Fees Received in Advance |
| Output VAT | 2035 | Output VAT Payable |
| Input VAT | 1035 | Input VAT Recoverable |
| Cash | 1030 | Cash on Hand |
| Bank – operations | 1040 | Bank – Main Operations |
| Bank – fees collection | 1050 | Bank – Fees Collection |
| Bank transfer / gateway clearing | 6020 / 6030 | Bank Transfer Clearing / Payment Gateway Clearing |

---

## 4. Environment constraint: allowed posting dates

This instance's licence restricts posting dates to **November, December, January and
February** (`??11*|??12*|??01*|??02*`). Any other date is rejected before validation:

```
400 Internal_DataNotFoundFilter
"In the current company the date you've entered is outside the allowed interval
 (this is determined by the filter '??11*|??12*|??01*|??02*', which is defined by the license file)."
```

Every test posting — including the AL smoke tests — must use a date inside that window.

---

## 5. How to verify each step (after the setup exists)

1. **Configuration reads.** `POST /api/v2.0/companies(<guid>)/customers` with only a
   `displayName` must return a customer whose posting group is populated if you read it back
   through the BC client. (The v2.0 API does not expose posting-group fields, so use the BC
   client's Customer Card or `GET /ODataV4/Company('…')/Customer` for the check.)
2. **Invoice.** Post a sales invoice for a small amount (e.g. KES 1,000) dated inside the
   licence window and confirm:
   - Customer Ledger Entry: one entry, `Document Type = Invoice`, amount 1,000.
   - G/L Entries for the same document: **DR 1060** 1,000, **CR 4030** 1,000 (plus VAT lines
     only if a VAT product posting group applies).
   - Debits equal credits for the document number.
3. **Receipt.** Post a customer payment journal line against that invoice using the bank
   account for the channel and confirm: **DR 1040/1050/1030**, **CR 1060**, and that the
   invoice's `Remaining Amount` drops by the amount.
4. **Partial payment.** Repeat with half the amount: balance 500, invoice still open.
5. **Advance payment.** A receipt with no applied invoice must land in 2040 (fees received in
   advance) if that is the university's approved treatment — confirm with Finance before
   choosing between 2040 and an unapplied receivables credit.
6. **Vendor.** Only after Vendor Posting Group + Purchases & Payables Setup exist: post a
   vendor invoice (**DR expense, CR 2030**) and a vendor payment (**DR 2030, CR bank**).
7. **Negative paths.** Missing posting group, missing bank account, blocked customer, and a
   date outside the licence window must each return a `400` with the BC message preserved —
   never a 200 and never a partial posting.

---

## 6. What is deliberately not covered here

- **No AL object is added by this checklist.** Every item is standard Business Central
  configuration; the extension already reads these defaults.
- **No payment endpoint exists yet.** The API can generate an invoice or a credit memo
  (`POST /api/v1/finance/invoices`, `POST /api/v1/finance/credit-memos`); recording a student
  payment is still a Business Central task (standard Cash Receipts / payment journal), because
  the AL extension writes no ledgers by design.
- **Deployment is separate.** The live company runs an older extension: no `portalUsers` API
  page and no action codeunit published, so portal sign-in and every write endpoint fail
  before reaching any of the configuration above.
