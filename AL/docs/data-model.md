# Data Model — Chuka University Admissions & Registration (AL extension)

All sections below are **implemented**. The extension's on-prem object range is **50100–50199**: 50101–50107 are enums; 50109 is the smoke-test runner page; 50110–50111 are setup objects; 50120–50123 are the setup, registration, admissions, and smoke-test codeunits; 50130–50144 are academic objects; 50146–50149 are registration/finance objects; 50150–50152 are admissions objects; 50156–50160 are reports; 50163–50164 are finance objects; 50165–50179 are student/security objects; and 50180–50192 are charge/API objects.

## Common enums

50101 Application Status (Draft→Submitted→"HOD Approved"→Approved; Rejected), 50102 Admission Status, 50103 Registration Status (Open→Registered; Cancelled), 50104 Charge Account Type (G/L Account, Item), 50105 Qualification Level (ordinal 0–4), 50106 Gender, 50107 Application Fee Status (Not Paid/Paid/Waived).

## CHU University Setup (50110)

Singleton (`Primary Key` empty Code[10], lazy-inserted by codeunit 50120, which also creates the `CHUAPP`/`CHUADM`/`CHUREG` series and writes them into any blank series field — existing values are never overwritten). Fields → standard tables: `Application/Admission/Registration No. Series` → `No. Series`; posting-group defaults → `Customer Posting Group`, `Gen. Business Posting Group`, `VAT Business Posting Group`; `Default Upfront Payment %` (0–100, InitValue 50), `Application Fee`, `Application Fee Account` → `G/L Account`, `VC Signatory Name/Title`.

## CHU Programme (50130)

PK `Code` (user-assigned). Name, `Qualification Level` (50105), `No. of Stages` (≥1, InitValue 4; lowering blocked while allocations exist above the new count), Blocked, `Upfront Payment %` (0 = inherit setup default). OnDelete blocked by allocations.

## CHU Academic Year (50133) / CHU Semester (50136)

AY: PK `Code` + Description + ordered Start/End dates (shared `CheckDates`). Semester: PK `Code`, `Academic Year Code` → AY (child→parent), own ordered dates, key (YearKey: AY, Start Date). AY delete blocked while semesters reference it.

## CHU Unit (50139) / CHU Programme Unit (50142)

Unit: PK `Code`, Name, `Credit Hours` ≥ 0, Blocked; delete blocked by allocations. Programme Unit: PK (Programme, Unit, Stage); Stage ≥1 validated against the programme's stage count on insert; Mandatory (line-level fact); Unit Name FlowField; keys StageKey (Programme, Stage), UnitKey.

## CHU Application (50150)

PK `Application No.` (setup series, OnInsert). Applicant identity/contacts (DataClassification EndUserIdentityName where personal), Parent/Guardian block, `Programme Code`+`Academic Year Code` → master data, `Application Date` (OnInsert default), `Application Fee Status` (50107), Status (50101), audit fields per stage (HOD/Dean/Reject: by/date/comments). Keys: DupKey (National ID, Year), PassportKey (Passport, Year), StatusKey. OnDelete allowed only Draft/Rejected.

## Customer extension (50199)

An admitted student is a standard Business Central **Customer**. The extension stores university fields on that Customer: first/middle/last name, DOB, gender, National ID, programme, academic year, application number, admission date, and student-blocked flag. The Customer No. is the admission number and the receivables account. The former `CHU Student` table (50165) is obsolete and no longer receives records.

## CHU Charge (50180)

PK `Charge Code`. Description, `Account Type` (50104), `Account No.` (conditional relation: G/L Account | Item), Amount ≥ 0, scope fields `Programme Code`/Stage (0=any)/`Semester Code` (blank=any), Mandatory, `VAT Prod. Posting Group`. OnInsert/Modify require the account to be non-blank.

## CHU Student Registration (50195) / CHU Registered Unit (50196)

Header: PK `Registration No.` (setup series), `Student No.` → Student, `Semester Code` → Semester, Registration Date, Status (50103), Registered By/At; FlowFields Student Name/Programme/Customer No.; keys StudentSemester (Student, Semester — duplicate enforced in code), StatusKey. Line: PK (Registration No., Line No.), Unit → Unit, Stage, Mandatory snapshot, Status; Unit Name FlowField; line OnInsert delegates validation to codeunit 50121; OnDelete blocked on committed registrations.

## CHU Invoice Link (50147)

PK (Student, Charge, Semester, Invoice No.) — the uniqueness that stops duplicate billing. Amount, Invoice Date, Credited, Credit Memo No. Written only by codeunit 50121 (billing).

## Finance formula (codeunit 50121)

```
Due         = SUM(CHU Invoice Link.Amount) for student+semester
Unpaid      = SUM(Cust. Ledger Entry."Remaining Amt. (LCY)") for the linked invoices
Qualifying% = Round((Due - Unpaid)/Due * 100, 0.01), clamped to 0..100 (Due=0 → 100)
```

Unposted invoices count as due (registration stays blocked until posted and paid). `Remaining Amt.` accounts for applied payments and applied credit memos; partial payments work automatically. Threshold: programme `Upfront Payment %` > 0 wins, else setup `Default Upfront Payment %`.

## Standard BC records used by the extension

`No. Series` (+ Line), `Customer` (created by admission; posting groups from setup), `Sales & Receivables Setup` (Invoice/Credit Memo Nos.), `Sales Header`/`Sales Line` (invoice + credit memo generation via standard validates), `Sales Invoice Header` (posted-invoice eligibility for credit memos), `Cust. Ledger Entry` (qualifying-payment formula, read-only). **Never written by the extension:** G/L, Customer Ledger, VAT, posted documents.
