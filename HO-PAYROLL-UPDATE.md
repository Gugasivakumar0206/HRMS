# HO monthly days and overtime

In HO Excel import & unit payroll, choose the payroll month and open Generate payroll drafts. Each employee has an Enter monthly input action for confirmed period days, payable days, deductions, other extra pay, overtime hours and hourly rate. A missing category can be proposed in the same form. Calculate and review before submitting for independent SuperAdmin approval. Payroll drafts use approved values only; monthly payable days do not post daily attendance.

OT amount is hours multiplied by hourly rate, rounded to paise. It is separate from other extra pay and included once in earnings and net. Salary registers, salary slips and password-protected PDFs show it separately. Old payroll records without OT fields remain supported. November 2026 HO period basis defaults to the confirmed 24 days; other months require an explicit basis.

The private source staging helper supports verified profile, bank, salary-component and payroll-unit proposals from a separately supplied JSON source. Existing differing bank values and confirmed rates are retained for review. Shared/non-numeric biometric IDs are held. Combined Basic + DA remains combined when that is what the source provides. Historical source days and deductions are not automatically carried into a new month. No candidate source data or credentials belong in this repository.

The source staging helper creates an approval request; it does not approve it. After each approval, refresh readiness. Resolve all holds, generate overall or unit payroll drafts, review and submit for approval, then export approved salary and bank statements. A verified local package does not prove that office collectors are currently delivering fresh punches.

Validation: calculation and input tests; rollback-only source approval, monthly approval and payroll draft reconciliation; authenticated HTTP preview; production build; update preflight, backup invocation, preserved settings, idempotency and unexpected-code rejection in an isolated deployment fixture.
