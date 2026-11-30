$ErrorActionPreference='Stop';$root=$PSScriptRoot;$settings=Get-Content -LiteralPath (Join-Path $root 'private\server.json') -Raw|ConvertFrom-Json
if(-not(Get-NetIPAddress -AddressFamily IPv4 -IPAddress $settings.lan_address -ErrorAction SilentlyContinue)){throw 'Configured Veem LAN IP is not assigned to this host.'}
if(Get-ScheduledTask -TaskName 'AksharaReact-ASSM-PunchFetch' -ErrorAction SilentlyContinue){throw 'Review/disable the Veem pull task before switching to source-server push. No task was changed.'}
$configFile=Join-Path $root 'app\var\sync-private\receiver.json';$config=Get-Content -LiteralPath $configFile -Raw|ConvertFrom-Json;$config.host='0.0.0.0';$config.allowed_ips=@('127.0.0.1','::1',$settings.lan_address,'192.168.6.200');$config|ConvertTo-Json -Depth 8|Set-Content -LiteralPath $configFile -Encoding UTF8
$name='AksharaReact-ASSM-Push-'+$settings.receiver_port
if(-not(Get-NetFirewallRule -Name $name -ErrorAction SilentlyContinue)){New-NetFirewallRule -Name $name -DisplayName $name -Direction Inbound -Action Allow -Protocol TCP -LocalPort $settings.receiver_port -LocalAddress $settings.lan_address -RemoteAddress 192.168.6.200 -Profile Any|Out-Null}
$dest=Join-Path $root 'ASSM-Push-Package';New-Item -ItemType Directory -Path $dest -Force|Out-Null
foreach($f in @('Collect-ASSM.ps1','Install-ASSM-Collector.ps1','Grant-ASSM-ReadOnly.sql')){Copy-Item -LiteralPath (Join-Path $root ('collectors\assm\'+$f)) -Destination $dest -Force}
$source=Get-Content -LiteralPath (Join-Path $root 'collectors\assm\collector.local.json') -Raw|ConvertFrom-Json;$source.receiver_url='https://'+$settings.lan_address+':'+$settings.receiver_port;$source.sql_server='(local)';$source.sql_credential_file='';$source|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $dest 'collector.local.json') -Encoding UTF8
foreach($listener in @(Get-NetTCPConnection -LocalPort $settings.receiver_port -State Listen -ErrorAction SilentlyContinue)){$p=Get-CimInstance Win32_Process -Filter ("ProcessId="+$listener.OwningProcess);if($p.ExecutablePath -ne (Join-Path $root 'runtime\node\node.exe') -or $p.CommandLine -notmatch 'punch-receiver.mjs'){throw 'Receiver port is owned by another app; refusing to stop it.'};Stop-Process -Id $p.ProcessId}
& (Join-Path $root 'Start-Server.ps1')
Write-Output ('Copy this PRIVATE folder to ASSM: '+$dest)
Write-Output ('On ASSM test: Test-NetConnection '+$settings.lan_address+' -Port '+$settings.receiver_port)
Write-Output 'Then use Collect-ASSM.ps1 -TestConnectionOnly and install the source-server collector. Do not run both pull and push schedules.'
