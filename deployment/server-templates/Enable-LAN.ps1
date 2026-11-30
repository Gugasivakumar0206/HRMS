param([string[]]$OfficeNetworks=@('192.168.0.0/18'))
$ErrorActionPreference='Stop';$settings=Get-Content -LiteralPath (Join-Path $PSScriptRoot 'private\server.json') -Raw|ConvertFrom-Json
if($settings.local_only){throw 'This is a LocalOnly installation.'}
$name='AksharaReact-Office-'+$settings.app_port
if(Get-NetFirewallRule -Name $name -ErrorAction SilentlyContinue){Write-Output 'Rule exists; review before changing its scope.';return}
New-NetFirewallRule -Name $name -DisplayName $name -Direction Inbound -Action Allow -Protocol TCP -LocalPort $settings.app_port -LocalAddress $settings.lan_address -RemoteAddress $OfficeNetworks -Profile Any|Out-Null
Write-Output 'Office app port enabled for the specified office networks only. No SQL/ingest port is exposed.'
