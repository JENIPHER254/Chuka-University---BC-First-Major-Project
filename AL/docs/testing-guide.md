# Testing Guide — compile, publish, verify

## 1. Compile (everything at once)

Ctrl+Shift+B with `.alpackages` symbols (Microsoft Base Application 26.18.55014.0 + System/Application/System Application/Business Foundation). Expected: **0 errors, 0 warnings that block**.

Symbol-dependent points the compiler may flag first (fix with IntelliSense, keep names as resolved):

1. `NoSeries.GetNextNo(SeriesCode, WorkDate(), true)` — codeunit `No. Series`; used in tables 50150/50165/50195 and `CHUKA Registration Management` billing. It has been matched against the BC24+ refactor, but if the third parameter or name differs in your exact 26.18 symbol set, the compiler message tells the truth — adjust all call sites identically and update architecture.md.
2. `CustLedgEntry."Remaining Amt. (LCY)"` and `"Amount (LCY)"` on `Cust. Ledger Entry`.
3. Conditional `TableRelation = if (...) "G/L Account" else if (...) Item` syntax on `CHU Charge`.
4. `[TryFunction]` procedures in the smoke tests.
5. RDLC layouts: five hand-written minimal layouts at `src/Documents/Layouts/*.rdl` — the compiler validates them on build. If a layout error appears, it names the element; the files follow one identical skeleton (DataSource → DataSet → ReportSections → Body{Tablix|Textboxes}) so fixing one usually fixes all.

## 2. Publish & first-run tour

F5 (or `AL: Publish without debugging`), web client at `http://localhost:8080/BC260`.

1. **Setup:** open *University Setup*. A fresh company is materialized with the `CHUAPP`/`CHUADM`/`CHUREG` series already created and filled in; an existing row that still has blank series is repaired with the **Create Default Number Series** action. Then set the posting group defaults from your chart (required before the first admission, not before the first application), upfront 50, fee + fee G/L account, VC signatory.
2. **Master data:** Programmes (code/name/stages, units part per stage), Academic Years → Semesters → Units; allocate units via Programme card.
3. **Application → approval:** create an application (fee status Paid or Waived), **Submit** → **HOD Approve** → **Dean Approve**. Expect: student + standard Customer appear (Customer No. = admission No.), application Approved.
4. **Charges + invoice:** create `TUITION01` (G/L account, amount, VAT group as needed) → on the Student card or via the API codeunit generate the invoice → finance user opens/post it from standard Sales Invoices → apply the payment from Cash Receipts.
5. **Registration:** new registration for the student/semester, add units (grid validates at insert), **Commit Registration**. Watch the threshold messages with 0%/partial/full payments.
6. **Credit memo:** for a dropped unit, run finance `CreateCreditMemo` (only after the invoice is posted).
7. **Reports:** search each of the five report names; the Admission Letter uses the filter for a single student and the VC signatory from setup.

## 3. Smoke tests (automated, framework-free)

Search **Chuka Smoke Test Runner** — **run in a TEST company only** (it creates and deletes test records, including a standard Customer and a synthetic Cust. Ledger Entry row). Covers: submission validation, Dean-before-HOD rejection, duplicate admission block, duplicate unit-registration block, payment-threshold blocking for an unpaid semester (0% < 50%), the partial-payment threshold pass (50% unpaid = 50% required registers fine), stage/data guards (allocation above stage count, stage-count reduction, deletion guards), and API error paths. All data uses `TST` prefixes and cleans up.

Compile notes (BC26 / AL 18.1): the project carries explicit dependencies on System Application, Business Foundation and Base Application in `app.json` and the module source does not declare `namespace` directives — with the AL 18.1 compiler, named-namespace files cannot resolve root-namespace Base App objects (e.g. `Customer`, `No. Series`) by bare name. The old BC23-era `No. Series List` page is now shipped as page 456 `No. Series`, and `No. Series Line` has `"Increment-by No."` instead of `"Incrementing Nos."`.

## 4. Microsoft Test Framework layer (prerequisite, next step)

`.alpackages` has no test framework symbols yet; the full `src/Tests/Codeunits` layer (proper tests for every master rule) waits on:

1. Publish the **Tests-TestFramework** apps for BC26 from your installation media into the BC260 instance,
2. `AL: Download Symbols`, then add the framework dependency to `app.json` — only then are test codeunits referencing `Library Assert`/`Test Mgt.` compilable.

Additional coverage to port into framework tests afterwards: permission enforcement per role (run codeunit.X under different users), positive threshold path with posted invoice + partial payment/credit memo, API error responses.

## 5. Manual matrices worth walking once

- **Approval order:** try Dean first (error), HOD→ Dean (success), HOD again after Submitted (error).
- **Duplicates:** two applications, same national ID/year (second submit fails); Dean-approve the same application twice (second fails).
- **Deletion guards:** delete referenced programme/unit/year (errors); delete allocations first (succeeds).
- **Stages:** allocation stage 5 on a 4-stage programme (error); reduce stages below an allocated stage (error).
- **Duplicate billing:** generate the invoice twice (second reports nothing eligible).
- **Threshold:** registration with an unposted invoice (blocked); partially applied payment below 50% (blocked); at/above 50% (permitted).
