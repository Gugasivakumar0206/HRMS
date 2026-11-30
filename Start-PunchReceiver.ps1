param([string]$AssmAddress='192.168.6.200',[string]$NodePath='C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1118-904-0_26.1118.904.0_x64__3k8sg7r9htsxt\dependencies\node\bin\node.exe',[switch]$ConfigureFirewall)
$ErrorActionPreference='Stop'
if($ConfigureFirewall){
 $ruleName='AksharaReact-ASSM-TLS-Collector-4017'
 $existing=Get-NetFirewallRule -Name $ruleName -ErrorAction SilentlyContinue
 if(-not $existing){New-NetFirewallRule -Name $ruleName -DisplayName $ruleName -Direction Inbound -Action Allow -Protocol TCP -LocalPort 4017 -RemoteAddress $AssmAddress -Profile Any | Out-Null}else{
  $ports=$existing | Get-NetFirewallPortFilter;$addresses=$existing | Get-NetFirewallAddressFilter
  if([string]$ports.LocalPort -ne '4017' -or @($addresses.RemoteAddress).Count -ne 1 -or $addresses.RemoteAddress -ne $AssmAddress){throw 'Existing receiver firewall rule differs. Review before changing it.'}
 }
}
$listener=Get-NetTCPConnection -State Listen -LocalPort 4017 -ErrorAction SilentlyContinue
if(-not $listener){Start-Process -FilePath $NodePath -ArgumentList '--max-old-space-size=256','--max-semi-space-size=4','server/punch-receiver.mjs' -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -RedirectStandardOutput (Join-Path $PSScriptRoot 'var\receiver.log') -RedirectStandardError (Join-Path $PSScriptRoot 'var\receiver-error.log')}
Write-Output 'Dedicated punch receiver start requested. React remains on loopback port 4016. Verify /health with the pinned collector connection test.'
