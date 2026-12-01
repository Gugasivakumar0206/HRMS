param([string]$ServerRoot='D:\Akshara-HRMS-Full-Server-20261123',[string]$Unit='akshara_ho',[string]$Month='2026-11')
$ErrorActionPreference='Stop'
$identity=[Security.Principal.WindowsIdentity]::GetCurrent()
if(!(New-Object Security.Principal.WindowsPrincipal($identity)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)){throw 'Run this read-only diagnostic in Administrator PowerShell on VeemBackup.'}
$node=Join-Path $ServerRoot 'runtime\node\node.exe'
$helper=Join-Path $PSScriptRoot 'attendance-report.mjs'
foreach($file in @($node,$helper)){if(!(Test-Path -LiteralPath $file)){throw ('Required file missing: '+$file)}}
& $node --max-old-space-size=384 $helper $ServerRoot $Unit $Month
if($LASTEXITCODE -ne 0){throw 'Read-only diagnostic failed. Send its output; no employee, attendance or payroll data was changed.'}
