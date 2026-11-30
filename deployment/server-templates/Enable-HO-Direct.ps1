param([string]$ServerRoot='D:\Akshara-HRMS-Full-Server-20261123',[string]$PythonPath='D:\AksharaHRMS-Test\runtime\python\python.exe')
$ErrorActionPreference='Stop';$root=[IO.Path]::GetFullPath($ServerRoot).TrimEnd('\');$app=Join-Path $root 'app'
foreach($required in @('private\server.json','app\server\direct-ho-poller.mjs','app\collector\Read-HO-Devices.py','app\collector\vendor\zk\base.py')){if(!(Test-Path -LiteralPath (Join-Path $root $required))){throw ('Apply the code update first; required file missing: '+$required)}}
if(!(Test-Path -LiteralPath $PythonPath)){throw 'Provide the existing Python runtime path. No runtime or old app was deleted.'}
$settings=Get-Content -LiteralPath (Join-Path $root 'private\server.json') -Raw|ConvertFrom-Json
$receiver=Get-Content -LiteralPath (Join-Path $app 'var\sync-private\receiver.json') -Raw|ConvertFrom-Json
$configPath=Join-Path $app 'var\sync-private\direct-ho.json'
if(Test-Path -LiteralPath $configPath){Copy-Item -LiteralPath $configPath -Destination ($configPath+'.backup-'+(Get-Date -Format 'yyyyMMdd-HHmmss'))}
$config=@{enabled=$true;actor_id=$receiver.actor_id;python_path=[IO.Path]::GetFullPath($PythonPath)}
[IO.File]::WriteAllText($configPath,($config|ConvertTo-Json),(New-Object Text.UTF8Encoding($false)))
# Prevent two upstream channels from producing the same HO event; other units are unchanged.
$bridge=Join-Path $root 'collectors\tenant-collectors.json'
if(Test-Path -LiteralPath $bridge){Copy-Item -LiteralPath $bridge -Destination ($bridge+'.before-direct-ho-'+(Get-Date -Format 'yyyyMMdd-HHmmss'));$b=Get-Content -LiteralPath $bridge -Raw|ConvertFrom-Json;foreach($s in $b.sources){if($s.scope -eq 'akshara_ho'){$s.enabled=$false}};[IO.File]::WriteAllText($bridge,($b|ConvertTo-Json -Depth 12),(New-Object Text.UTF8Encoding($false)))}
$node=Join-Path $root 'runtime\node\node.exe'
foreach($listener in @(Get-NetTCPConnection -LocalPort $settings.app_port -State Listen -ErrorAction SilentlyContinue)){$process=Get-CimInstance Win32_Process -Filter ('ProcessId='+$listener.OwningProcess);if($process.ExecutablePath -ne $node -or $process.CommandLine -notmatch 'server[/\\]index.mjs'){throw 'Refusing to stop another application.'};Stop-Process -Id $process.ProcessId}
& (Join-Path $root 'Start-Server.ps1')
Write-Output 'HO serial-verified direct poller enabled every five minutes while this app is running. Verify Attendance View collector status after the first read. Old vendor jobs and other units were not edited.'
