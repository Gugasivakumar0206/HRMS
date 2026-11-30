$ErrorActionPreference='Stop'
$identity=[Security.Principal.WindowsIdentity]::GetCurrent();$principal=New-Object Security.Principal.WindowsPrincipal($identity)
if(!$principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)){throw 'Run this on the local laptop from Administrator PowerShell; changing a Windows firewall rule requires that privilege.'}
if(!(Get-NetIPAddress -AddressFamily IPv4 -IPAddress '192.168.200.104' -ErrorAction SilentlyContinue)){throw 'Laptop IP changed again. Update the private collector receiver URL before opening this scoped rule.'}
$name='AksharaReact-ASSM-LocalReceiver-4017'
$existing=Get-NetFirewallRule -Name $name -ErrorAction SilentlyContinue
if(!$existing){New-NetFirewallRule -Name $name -DisplayName 'Akshara HRMS ASSM scoped TLS receiver' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 4017 -LocalAddress '192.168.200.104' -RemoteAddress '192.168.6.200' -Profile Any | Out-Null}
else{Enable-NetFirewallRule -Name $name | Out-Null}
Write-Output 'Local TLS receiver port 4017 allowed only from ASSM source 192.168.6.200 to this laptop. No SQL port or general network access was opened.'
