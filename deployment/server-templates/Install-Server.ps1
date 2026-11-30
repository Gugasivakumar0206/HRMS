param([string]$LanAddress='192.168.2.16',[int]$AppPort=8093,[int]$DatabasePort=3317,[int]$ReceiverPort=4017,[string]$LegacyAppPath='D:\AksharaHRMS-Test\app',[string]$AssmSqlServer='192.168.6.200',[switch]$LocalOnly,[switch]$SkipLegacyBackup,[switch]$ConfigureFirewall)
$ErrorActionPreference='Stop';$root=[IO.Path]::GetFullPath($PSScriptRoot);$node=Join-Path $root 'runtime\node\node.exe';$mysql=Join-Path $root 'runtime\mysql\bin\mysqld.exe';$app=Join-Path $root 'app';$private=Join-Path $root 'private';$logs=Join-Path $root 'logs';$marker=Join-Path $private 'installed.json'
if(-not [Environment]::Is64BitOperatingSystem){throw '64-bit Windows required.'}
if((@($AppPort,$DatabasePort,$ReceiverPort)|Select-Object -Unique).Count -ne 3 -or @($AppPort,$DatabasePort,$ReceiverPort|Where-Object {$_ -lt 1024 -or $_ -gt 65535}).Count){throw 'Choose three distinct ports from 1024 to 65535.'}
$legacy=[IO.Path]::GetFullPath($LegacyAppPath);if($root -eq $legacy -or $root.StartsWith($legacy.TrimEnd('\')+'\',[StringComparison]::OrdinalIgnoreCase)){throw 'Extract into a NEW folder outside the old app. Existing installations are never replaced.'}
New-Item -ItemType Directory -Path $private,$logs -Force|Out-Null
if(Test-Path -LiteralPath $marker){Write-Output 'Already installed. Starting this copy without restoring or overwriting data.';& (Join-Path $root 'Start-Server.ps1');return}
if(-not $LocalOnly -and -not(Get-NetIPAddress -AddressFamily IPv4 -IPAddress $LanAddress -ErrorAction SilentlyContinue)){throw 'LanAddress is not assigned to this server. Pass its actual existing IPv4 address; this installer does not change NIC settings.'}
foreach($port in @($AppPort,$DatabasePort,$ReceiverPort)){if(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue){throw "Port $port is occupied. No existing process/service was changed; choose another port."}}
& $node --version;if($LASTEXITCODE -ne 0){throw 'Bundled Node cannot run on this Windows host.'}
& $mysql --version;if($LASTEXITCODE -ne 0){throw 'MySQL runtime failed. Check Visual C++ prerequisite in START-HERE.md.'}
$data=Join-Path $root 'data\mysql';if(Test-Path -LiteralPath $data){throw 'A partial data directory exists. Preserve it and review logs; installer will not delete or re-initialise it.'}
$settings=[ordered]@{lan_address=$LanAddress;app_port=$AppPort;database_port=$DatabasePort;receiver_port=$ReceiverPort;legacy_app=$legacy;assm_sql_server=$AssmSqlServer;local_only=[bool]$LocalOnly}
$settings|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $private 'server.json') -Encoding UTF8
if(-not $SkipLegacyBackup){
 if(-not(Test-Path -LiteralPath (Join-Path $legacy 'storage\app\private\tenants'))){throw 'Old tenant folder is missing. Correct LegacyAppPath before installation.'}
 $backup=Join-Path $root ('backups\legacy-'+(Get-Date -Format 'yyyyMMdd-HHmmss'))
 & $node --max-old-space-size=192 (Join-Path $app 'server\deploy-config.mjs') legacy-backup $backup
 if($LASTEXITCODE -ne 0){throw 'Legacy SQLite backup failed. New database was not initialised.'}
 foreach($relative in @('storage\app\private\documents','storage\app\private\policies','storage\app\public')){if(Test-Path -LiteralPath (Join-Path $legacy $relative)){Copy-Item -LiteralPath (Join-Path $legacy $relative) -Destination (Join-Path $backup ($relative.Replace('\','-'))) -Recurse}}
 Get-ScheduledTask -ErrorAction SilentlyContinue|Where-Object {$_.TaskName -match 'HRMS|Punch|Akshara'}|Select-Object TaskName,TaskPath,State,Actions|Export-Clixml -LiteralPath (Join-Path $backup 'existing-task-inventory.xml')
}else{Write-Output 'Legacy backup explicitly skipped. Intended for isolated local smoke testing only.'}
$acl=New-Object Security.AccessControl.DirectorySecurity;$acl.SetAccessRuleProtection($true,$false)
foreach($person in @([Security.Principal.WindowsIdentity]::GetCurrent().Name,'NT AUTHORITY\SYSTEM','BUILTIN\Administrators')|Select-Object -Unique){$acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule($person,'FullControl','ContainerInherit,ObjectInherit','None','Allow')))}
Set-Acl -LiteralPath $root -AclObject $acl
New-Item -ItemType Directory -Path (Join-Path $root 'data') -Force|Out-Null
$ini=Join-Path $private 'my.ini';$base=(Join-Path $root 'runtime\mysql').Replace('\','/');$dataForward=$data.Replace('\','/');$logForward=(Join-Path $logs 'mysql-error.log').Replace('\','/')
@("[mysqld]","basedir=$base","datadir=$dataForward","port=$DatabasePort","bind-address=127.0.0.1","mysqlx=0","innodb_buffer_pool_size=64M","innodb_redo_log_capacity=32M","performance_schema=OFF","max_connections=40","table_open_cache=400","max_allowed_packet=64M","log-error=$logForward")|Set-Content -LiteralPath $ini -Encoding ASCII
$init=Start-Process -FilePath $mysql -ArgumentList ('--defaults-file="'+$ini+'"'),'--initialize-insecure','--console' -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logs 'mysql-initialize.log') -RedirectStandardError (Join-Path $logs 'mysql-initialize-error.log') -Wait -PassThru;if($init.ExitCode -ne 0){throw 'MySQL initialisation failed. Preserve files and read logs.'}
Start-Process -FilePath $mysql -ArgumentList ('--defaults-file="'+$ini+'"'),'--console' -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logs 'mysql.log') -RedirectStandardError (Join-Path $logs 'mysql-process-error.log')
for($i=0;$i -lt 60;$i++){if(Get-NetTCPConnection -LocalPort $DatabasePort -State Listen -ErrorAction SilentlyContinue){break};Start-Sleep -Milliseconds 500}
& $node (Join-Path $app 'server\deploy-config.mjs') bootstrap;if($LASTEXITCODE -ne 0){throw 'Database account setup failed. No source database was changed.'}
$admin=Join-Path $private 'mysql-admin.cnf';$dump=Join-Path $root 'database\snapshot.sql';$client=Join-Path $root 'runtime\mysql\bin\mysql.exe'
$restore=Start-Process -FilePath $client -ArgumentList ('--defaults-extra-file="'+$admin+'"'),'--default-character-set=utf8mb4','--binary-mode','--database=akshara_hrms_server' -RedirectStandardInput $dump -RedirectStandardOutput (Join-Path $logs 'restore.log') -RedirectStandardError (Join-Path $logs 'restore-error.log') -WindowStyle Hidden -PassThru -Wait
if($restore.ExitCode -ne 0){throw 'Snapshot restore failed. Preserve this isolated copy and review restore-error.log.'}
# A fresh certificate is created for the loopback-only ingest receiver on this server.
$cert=New-SelfSignedCertificate -DnsName 'localhost' -CertStoreLocation 'Cert:\CurrentUser\My' -NotAfter (Get-Date).AddMonths(12) -KeyExportPolicy Exportable
try{
 $public="-----BEGIN CERTIFICATE-----`n"+[Convert]::ToBase64String($cert.RawData,[Base64FormattingOptions]::InsertLineBreaks)+"`n-----END CERTIFICATE-----`n"
 [IO.File]::WriteAllText((Join-Path $private 'receiver-cert.pem'),$public)
 $rsa=[Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPrivateKey($cert);$parameters=$rsa.ExportParameters($true)
 # Node exports the RSA key from a temporary password-protected PFX; the password stays in a private local file.
 function B64Url([byte[]]$value){return [Convert]::ToBase64String($value).TrimEnd('=').Replace('+','-').Replace('/','_')}
 $jwk=[ordered]@{kty='RSA';n=(B64Url $parameters.Modulus);e=(B64Url $parameters.Exponent);d=(B64Url $parameters.D);p=(B64Url $parameters.P);q=(B64Url $parameters.Q);dp=(B64Url $parameters.DP);dq=(B64Url $parameters.DQ);qi=(B64Url $parameters.InverseQ)}
 $jwk|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $private 'receiver-jwk.json') -Encoding UTF8
 & $node (Join-Path $root 'deploy\export-key.mjs')
 if($LASTEXITCODE -ne 0){throw 'Receiver private key conversion failed.'}
}finally{Remove-Item -LiteralPath ('Cert:\CurrentUser\My\'+$cert.Thumbprint) -ErrorAction SilentlyContinue}
& $node (Join-Path $app 'server\deploy-config.mjs') configure;if($LASTEXITCODE -ne 0){throw 'Application configuration failed.'}
& $node (Join-Path $app 'server\deploy-config.mjs') verify;if($LASTEXITCODE -ne 0){throw 'Restored snapshot verification failed.'}
@{installed_at=(Get-Date).ToUniversalTime().ToString('o');root=$root}|ConvertTo-Json|Set-Content -LiteralPath $marker -Encoding UTF8
& (Join-Path $root 'Start-Server.ps1')
if($ConfigureFirewall -and -not $LocalOnly){& (Join-Path $root 'Enable-LAN.ps1')}
Write-Output 'Installed parallel review copy. Existing HRMS, SQL databases, source files and old collector tasks remain intact.'
