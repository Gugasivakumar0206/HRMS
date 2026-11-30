# Akshara React HRMS — Windows Server 2025 review package

Prepared 23 November 2026 for VeemBackup, existing LAN address `192.168.2.16`. This package is a parallel installation with current local HRMS data. It is not a claim that every unit's live device collection has already been verified.

## What is inside

- Ready React website, full application source, server dependencies and optional frontend-build dependency ZIP.
- Portable Node 24 x64 and MySQL 8.4 x64 runtimes. No npm installation is needed to run the website. Third-party licences are in runtime/licenses. MySQL's Windows prerequisite is Microsoft Visual C++ 2019-compatible redistributable; runtime loading is checked before installation.
- Consistent MySQL snapshot: 149,687 original source records and 31,145 app rows at export, including 3,966 non-archived employee profiles across eight units, existing local user accounts, approvals/settings and imported raw punches. Existing profile data is retained. Active browser sessions are cleared only in the newly restored copy.
- Private uploaded documents and available legacy policy files; historical import source references; unit verification workbooks and trial guide.
- All-unit read-only tenant bridge, ASSM remote SQL collector and optional ASSM-source push configuration.
- Android review APK with editable server address. Device/network/GPS execution still needs testing.
- SuperAdmin Management Overview: budgets, approved bills/payments, payroll gross/net, tracked operating cost, unit charts, all-unit pending approval queue and saved-absence analytics. It does not implement a general accounting ledger, bank balance or employer statutory cost engine.

The package contains employee/bank details and private local review-account credentials under `private/review-logins.md`. Copy only to authorised servers. The installed folder is restricted to the installer, SYSTEM and Administrators; add only the required task account deliberately. Do not serve this folder through IIS or place it inside an existing web root. The Node app serves only its dist directory and authenticated APIs.

## 1. Preserve old installation first — DO NOT DELETE IT

**Keep `D:\AksharaHRMS-Test\app` in place.** The new all-unit bridge reads old `storage\app\private\tenants\<unit>.sqlite` files. Existing HO/device/SQL collector tasks still write those source files. Removing the old application or changing that source path can stop punches even if the new website opens successfully.

The installer backs up the old tenant SQLite databases with online SQLite backup, copies policy/document/public upload folders when present, preserves its .env privately and records old HRMS scheduled-task settings before creating the new database. This is an additional backup, not permission to remove the old application.

Also preserve/check before any future retirement:

1. Full old app folder, `.env`, all tenant SQLite databases **including any live WAL/SHM state through a consistent backup**, registry/access configuration and storage/app private/public uploads; employee photos, documents, templates, policies, licences and generated letters.
2. Every upstream collector directory, e.g. `D:\sql-punch-bridge`, `D:\HRMS-SQL-Test\autosync`, device/SQL mapping/configuration, its status/cursor/outbox, service/task account identities and DPAPI credential files. Password-protected task credentials are not portable between Windows identities/machines; recreate them under the intended task account. Do not paste secrets into chat.
3. Existing scheduled tasks/services, application/proxy bindings, certificate/private-key backups, DNS/static-IP settings and firewall scopes. Do not stop vendor card-reader/Prime jobs.
4. SQL Server `PrimeERP_ASSM` and other vendor payroll databases: take verified SQL backups using their existing DBA process; do not delete/detach source databases or source tables. This React MySQL snapshot is not a backup of the live Prime database.
5. Last payroll registers, bank payment instructions, payslips, advance/loan opening balances, salary changes, settlement/audit history and any changes made on the old server after this package's snapshot. These are not silently overwritten/merged from old profiles by the punch bridge.

**Only a redundant downloaded/extracted old ZIP may be removed after verifying a separate backup and a healthy new installation.** Do not delete old app/data/collector folders until every unit's replacement collection and reconciled history have passed cutover. No delete command is included.

## 2. Extract into a NEW directory

Example destination: `D:\AksharaHRMS-React-20261123`. Open Administrator PowerShell:

```powershell
Expand-Archive -LiteralPath 'D:\Downloads\Akshara-HRMS-Full-Server-20261123.zip' -DestinationPath 'D:\AksharaHRMS-React-20261123'
cd 'D:\AksharaHRMS-React-20261123'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Verify-Package.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Install-Server.ps1 -LanAddress '192.168.2.16' -LegacyAppPath 'D:\AksharaHRMS-Test\app' -AssmSqlServer '192.168.6.200' -ConfigureFirewall
```

Use the actual downloaded ZIP location. Installation uses separate ports: **website 8093**, MySQL **3317 loopback only**, ingest **4017 loopback only**. It refuses occupied ports or existing data directories rather than killing services or overwriting data. Old 8090 app continues unchanged. If a chosen port is occupied, supply unused `-AppPort`, `-DatabasePort`, `-ReceiverPort` values; record them in the rollout sheet.

The installer does not change NIC IP/subnet/gateway. Keep `192.168.2.16` reserved/static using your existing network setup. The optional LAN firewall rule permits the website only from the previously supplied office network `192.168.0.0/18`; call Enable-LAN.ps1 with narrower `-OfficeNetworks` if required. No SQL/ingest port or public internet rule is opened by default. Do not use port-forwarding as a substitute for authenticated HTTPS deployment.

If installation fails, preserve `logs` and the new partial folder. Do not rerun by deleting data, and do not point it at the old application. A complete new installation is marked private/installed.json; subsequent Install-Server runs start that copy without restoring over its data.

## 3. Open and check the website

- On VeemBackup: `http://127.0.0.1:8093/`
- Office LAN: `http://192.168.2.16:8093/`
- Employee portal: `http://192.168.2.16:8093/employee`

Use existing restored HRMS accounts; local-review credentials are in the private file if needed. Verify each role/unit and use designated trial employees. Real HR/HOD/EDP/Accounts accounts still need appropriate module permissions and approval routes. SuperAdmin sees Management Overview, can create budget allocations and can decide only assigned next-stage approvals; the dashboard does not bypass approval routes.

This is an office-LAN HTTP review setup, explicitly configured to allow its session cookie on HTTP. For public users, mobile GPS and internet-facing deployment, use a trusted HTTPS reverse proxy/certificate and set app/.env `COOKIE_SECURE=1`. Keep port8093 restricted behind that proxy and verify the public hostname before switching APK/users. The old public `http://hrms.akshera.com:8090` is **not changed** by extracting this ZIP.

## 4. All-unit punching on VeemBackup

Run read-only checks:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Run-Unit-Collector.ps1 -TestOnly
```

It reads the confirmed old tenant path for each unit and reports latest source punch and November candidate rows; it sends no punches in test mode. `collectors/tenant-collectors.json` contains per-unit source paths, enable flags and scoped tokens. Paths are `<old app>\storage\app\private\tenants\<unit>.sqlite`.

| Unit | Existing imported profiles | Default bridge |
|---|---:|---|
| HO (`akshara_ho`) | 111 | Read old HO tenant, match exact Machine ID |
| ASM Unit1 (`aks_spin1`) | 605 | Read same-unit tenant if current punches arrive there |
| ASM Unit2 (`aks_spin2`) | 418 | Same-unit tenant; profiles still need verification |
| Rudra1 (`rudra1`) | 713 | Same-unit tenant; profiles still need verification |
| Rudra II/III (`rudra2`) | 597 | Same-unit tenant |
| Akshera Papers (`aks_papers`) | 256 | Same-unit tenant |
| Aruldevi (`aruldevi`) | 97 | Same-unit tenant |
| ASSM (`adisankara`) | 1,169 | Tenant bridge disabled; use Prime SQL collector below |

For a missing file or stale latest punch, check the **existing upstream machine/SQL collector**. The bridge does not configure a biometric device or manufacture missing punches. A different live source path/schema must be verified and explicitly mapped. Do not enable ASSM tenant collection and Prime collection together by guess.

After confirming current source data:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Run-Unit-Collector.ps1
Get-Content '.\collectors\state\status.json'
```

Initial read covers November onwards; later reads use increasing source IDs plus a 48-hour overlap. Failed batches are retained, exact replay is idempotent, and cursor advances after ACK only. Unmatched/inactive/ambiguous machine IDs and invalid/future directions/times stay held. Do not delete outbox/cursor files to skip errors. Old raw events are expected immutable; older corrections require reviewed replay. Data from a unit-specific token cannot be posted to another unit.

## 5. ASSM connector RUNS ON VEEMBACKUP

Copying this package does not require installing Node/Python on the older ASSM server. Open VeemBackup PowerShell:

```powershell
Test-NetConnection 192.168.6.200 -Port 1433
cd 'D:\AksharaHRMS-React-20261123\collectors\assm'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Collect-ASSM.ps1 -TestConnectionOnly
```

The local receiver URL is `https://127.0.0.1:4017`, pinned to this server's newly generated certificate. SQL source is `192.168.6.200`, database `PrimeERP_ASSM`, table `dbo.hr_card_reader_data_21`, unit21. If SQL uses a named instance/custom TCP port, configure `sql_server` accordingly. A 1433 failure can indicate a different port; it is not proof that SQL data is absent.

Windows integrated authentication must be authorised for read-only SELECT on ASSM. Otherwise ask the DBA for a **dedicated read-only SQL login**; use the supplied commented grant template. Do not use/paste sa credentials. To schedule with a protected SQL login:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Install-ASSM-Collector.ps1 -Unattended -UseSqlLogin
```

Run setup as the intended task identity when storing SQL credentials; DPAPI credentials are account/machine bound. Without `-UseSqlLogin`, the scheduled Windows identity must already have SELECT rights. Test one collection and confirm Raw punch history/current collector contact first:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Collect-ASSM.ps1
Get-Content '.\state\status.json'
```

Keep vendor Prime CardReader jobs running. Our collector only SELECTs raw punches. In ASSM SSMS, execute `Check-November-Coverage.sql` to compare main/COC coverage and source server time. Main table unit21 is the current reviewed mapping. Additional relevant COC/other-unit tables require their schema and exact employee mapping before adding another collector source.

**If Veem → ASSM SQL is blocked:** there is an optional source-push alternative. On Veem run `Configure-ASSM-Push.ps1` as Administrator, which opens ingest4017 only from192.168.6.200 and creates ASSM-Push-Package with the correct pin/token and local SQL source. Copy that private folder to ASSM, run its connection check, then install its task there. This restarts only this package's ingest receiver. Do not run both pull and push schedules. No public tunnel, NIC/subnet change or broad firewall disable is included.

## 6. Start on reboot / collect every five minutes

After both first-run checks:

```powershell
cd 'D:\AksharaHRMS-React-20261123'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Install-Startup.ps1 -Unattended
```

This creates only `AksharaReact-Server-Review` and `AksharaReact-AllUnit-ReadOnly`. ASSM's separate five-minute task is installed from its collector folder. The selected task account must have filesystem read access to old tenants and access to this restricted new package. Existing HRMS tasks are not overwritten. A task result0 alone does not prove current biometric data arrived: confirm each unit's latest source punch, raw count, held count and receiver contact.

## 7. Attendance, payroll, registers and management

Raw import is automatic; attendance/payroll posting remains approved. Configure actual weekly-off/rotating roster, shifts/grace and ASSM common-shift policy. Preview punches, reconcile holds and approve attendance. Then Payroll Runs → November → cutoff → Load approved attendance. HO24 and ASSM Staff26 are saved; all-week worker monthly period/daily rates remain per employee, not Staff26. Unprocessed days do not become paid/absent automatically.

After payroll approval, salary register, salary slips/print PDF and bank review/SBI/NEFT exports are available. ASSM supplied salary-layout review preserves unsupported component fields as blank. Verify salary basis, Accounts/statutory calculations, advance/loan opening recoveries, beneficiary/master/remitter data and register totals. Bank instructions are not proof of payment. Statutory component automation, loan ledger and full accounting remain pending.

Management Overview shows only approved records. Operating cost = recorded expense bills + earned payroll/extra + separately recorded EB payments; net wages and bill settlements are displayed separately, not counted twice. Capital asset purchases/stock are excluded. Payroll reflects whole approved months touched by the filter, not daily accrual. Budgets require exact period match and show head/department-matched expenses; overlapping allocation scopes need reconciliation. Absenteeism uses saved Absent / processed scheduled days; holidays/weekoffs excluded, unknown/unprocessed days shown separately.

## 8. Rollback and eventual cleanup

Run Backup-New-App.ps1 before later upgrades. Stop-Server.ps1 gracefully stops only this new package's processes/database; it refuses ports owned by another installation. If rolling back a scheduled setup, disable only the new tasks by their exact names, stop this package, disable only its named firewall rule and keep its backup/data for reconciliation. The old app/source pipeline remains available because it was not replaced.

An old downloaded ZIP may be removed after checksum verification and an independent retained copy. **Old running application/source data may be retired only after:** full backups restored/tested, old-vs-new employee/payroll/approval/document changes reconciled, every unit has current punching after reboot/logoff, relevant reports/export totals verified, and the replacement collectors no longer depend on the old folder. At present the tenant bridge depends on it, so retain that folder. Do not delete Prime SQL databases, old collector credentials/outbox or licence/document history.

## Validation and limitations

An independent local portable install restored the snapshot successfully, verified all database table counts, logged in with the restored account, read all8 units/3,966 profiles and confirmed HO24/ASSM26 masters. Workflow/approval/attendance/payroll integration tests and all-unit source-schema read-only checks passed on that isolated copy. Actual VeemBackup installation, remote SQL/device connections, office firewall/LAN access and phone/browser visual checks have not been executed remotely. Server 2025 compatibility was checked against official Node/MySQL Windows requirements; the actual server runtime checks are part of the installer.

Runtime references: https://github.com/nodejs/node/blob/v24.x/BUILDING.md · https://dev.mysql.com/doc/refman/8.4/en/windows-installation.html
