$ErrorActionPreference='Stop';$root=$PSScriptRoot;$folder=Join-Path $root ('backups\react-'+(Get-Date -Format 'yyyyMMdd-HHmmss'));New-Item -ItemType Directory -Path $folder|Out-Null
$settings=Get-Content -LiteralPath (Join-Path $root 'private\server.json') -Raw|ConvertFrom-Json;$client=Join-Path $root 'private\mysql-admin.cnf'
& (Join-Path $root 'runtime\mysql\bin\mysqldump.exe') "--defaults-extra-file=$client" --single-transaction --skip-lock-tables --no-tablespaces --set-gtid-purged=OFF --hex-blob --default-character-set=utf8mb4 ("--result-file="+(Join-Path $folder 'database.sql')) akshara_hrms_server
if($LASTEXITCODE -ne 0){throw 'Backup failed; existing data not changed.'}
Copy-Item -LiteralPath (Join-Path $root 'app\var\private-uploads') -Destination $folder -Recurse -ErrorAction SilentlyContinue
Copy-Item -LiteralPath (Join-Path $root 'app\var\documents') -Destination $folder -Recurse -ErrorAction SilentlyContinue
Copy-Item -LiteralPath (Join-Path $root 'private') -Destination $folder -Recurse
Write-Output ('Private backup created: '+$folder)
