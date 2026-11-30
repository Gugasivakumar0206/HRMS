# Akshara HRMS

React / Node / MySQL HRMS source snapshot, 30 November 2026.

## Included
Web HR/Admin and employee portals, unit workflows, attendance register and source mapping, payroll, collector source, Windows server deployment templates, and Android wrapper source (24-Nov network-fix version).

The Android source predates the latest web screens; it is not a newly rebuilt APK. Deployment templates need runtime files and a verified release manifest; this repository alone is not the full server installer.

## Encrypted local data
`data-backups/local-20261130` contains an AES-256-GCM encrypted ZIP in numbered parts. It includes a consistent LAPTOP MySQL snapshot, migration baseline, available private uploads/documents, device-source files and selected HR workbooks. It is NOT the latest VeemBackup office-server database. Current server changes/punches must be backed up separately before deleting any original copy.

The SQL snapshot excludes active sessions. Account password hashes are protected inside the encrypted backup for restoration. Plaintext .env, collector credentials, recovery key, runtime binaries and raw HR spreadsheets are excluded from Git.

Keep the recovery key separately on a secure external drive. Do not commit it. Without that key the encrypted backup cannot be restored. Encryption and ZIP integrity were verified before copying. Git does not replace a tested server backup.

## Development
Use a supported Node runtime, `npm ci`, configure MySQL credentials locally in `.env`, restore approved local data privately, then `npm run build` and `npm start`. The app expects migrated baseline data including the private `migration/assm-october-sources.json`; restore it from the encrypted archive. Never publish that raw migration folder.

Local server defaults to port 4016, private MySQL 3316. Office installation uses its own settings. Read deployment scripts and verify paths before execution. Payroll, attendance and profile changes retain their business approval requirements.

## Verification at this snapshot
Production frontend build passed. Attendance/register/source-evidence/employee/portal/mapping tests and rollback-only manual attendance/leave approval checks passed. Browser visual verification remains pending because local automation could not initialize.
