param([Parameter(Mandatory=$true)][string]$BindAddress)
$ErrorActionPreference='Stop'
$address=$null
if (![Net.IPAddress]::TryParse($BindAddress,[ref]$address) -or $address.AddressFamily -ne [Net.Sockets.AddressFamily]::InterNetwork) { throw 'Enter this PC IPv4 address with -BindAddress.' }
if (Get-NetTCPConnection -State Listen -LocalPort 4016 -ErrorAction SilentlyContinue) { throw 'The desktop app is running on port 4016. Stop its Node server before starting mobile network review. Do not stop MySQL.' }
$env:HOST=$BindAddress
try {
 $nodePath='C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1118-904-0_26.1118.904.0_x64__3k8sg7r9htsxt\dependencies\node\bin\node.exe'
 Push-Location $PSScriptRoot
 Write-Host "Phone browser and local APK server: http://${BindAddress}:4016/?portal=employee"
 & $nodePath --max-old-space-size=384 --max-semi-space-size=4 server/index.mjs
} finally { Pop-Location; Remove-Item Env:HOST -ErrorAction SilentlyContinue }
