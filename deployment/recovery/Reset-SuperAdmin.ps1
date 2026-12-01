param([string]$ServerRoot='D:\Akshara-HRMS-Full-Server-20261123',[string]$Username='superadmin')
$ErrorActionPreference='Stop'
$identity=[Security.Principal.WindowsIdentity]::GetCurrent()
$principal=New-Object Security.Principal.WindowsPrincipal($identity)
if(!$principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)){throw 'Open PowerShell as Administrator on the HRMS server.'}
$root=[IO.Path]::GetFullPath($ServerRoot).TrimEnd('\')
$node=Join-Path $root 'runtime\node\node.exe'
$helper=Join-Path $PSScriptRoot 'reset-superadmin.mjs'
foreach($file in @($node,$helper,(Join-Path $root 'app\.env'),(Join-Path $root 'private\server.json'))){if(!(Test-Path -LiteralPath $file)){throw ('Installed server file missing: '+$file)}}
$manifest=Get-Content -LiteralPath (Join-Path $PSScriptRoot 'RECOVERY-MANIFEST.json') -Raw|ConvertFrom-Json
foreach($name in @('reset-superadmin.mjs','superadmin-reset-core.mjs')){if((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot $name) -Algorithm SHA256).Hash -ne $manifest.$name){throw 'Recovery helper integrity check failed.'}}
Write-Host ('Resetting password for existing active SuperAdmin: '+$Username)
$first=Read-Host 'New password (12 to 100 characters)' -AsSecureString
$second=Read-Host 'Confirm new password' -AsSecureString
$password=([PSCredential]::new($Username,$first)).GetNetworkCredential().Password
$confirmation=([PSCredential]::new($Username,$second)).GetNetworkCredential().Password
if($password -cne $confirmation){throw 'Passwords do not match. Nothing changed.'}
if($password.Length -lt 12 -or $password.Length -gt 100){throw 'Use 12 to 100 characters. Nothing changed.'}
$request=@{username=$Username;password_b64=[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($password));confirmed=$true;origin=($env:COMPUTERNAME+' / '+$identity.Name)}|ConvertTo-Json -Compress
$password=$null;$confirmation=$null;$first=$null;$second=$null
# Only ASCII JSON travels over standard input; the password is never a command argument or file.
$request | & $node $helper $root
$request=$null
if($LASTEXITCODE -ne 0){throw 'Password reset did not complete successfully. Read the error above.'}
Write-Host ('Use HR & Admin sign-in with username '+$Username+' and the new password you just entered.')
