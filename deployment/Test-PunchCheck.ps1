$ErrorActionPreference='Stop'
$checker=Join-Path $PSScriptRoot 'server-templates\Check-Punches.ps1'
$global:punchCheckFixture=@{calls=0;mappingCalls=0}
function Read-Host {param([string]$Prompt,[switch]$AsSecureString);if(!$AsSecureString){throw 'Password must be masked'};return (ConvertTo-SecureString 'Fixture-not-real-password!' -AsPlainText -Force)}
function Get-Credential {throw 'GUI credential prompt must not be used'}
function Invoke-RestMethod {
 [CmdletBinding()]param([Parameter(Position=0)][string]$Uri,[string]$Method='Get',[string]$ContentType,[string]$Body,$WebSession,$Headers,[switch]$DisableKeepAlive,[int]$TimeoutSec)
 if(!$DisableKeepAlive -or $TimeoutSec -ne 60){throw 'Every request must use a fresh connection and timeout'}
 $global:punchCheckFixture.calls++
 if($Uri -match '/api/auth/login$'){if(($Body|ConvertFrom-Json).username -ne 'superadmin'){throw 'Wrong fixture username'};return @{id=1;role='SuperAdmin'}}
 if($Uri -match '/api/workflow/records\?'){return @{items=@(@{id=783;status='Pending'});total=1}}
 if($Uri -match '/api/punches/remap\?' -and $Method -eq 'Post'){$global:punchCheckFixture.mappingCalls++;if(($Body|ConvertFrom-Json).month -ne '2026-11'){throw 'Wrong mapping month'};return @{mapped=0;remaining_held=0}}
 if($Uri -match '/api/punches/remap\?'){return @{preview_version='fixture';rows=@()}}
 if($Uri -match '/api/punch-status\?'){return @{saved_punches=5;held_punches=1;unmapped_punches=1;collector_contacts=@()}}
 if($Uri -match '/api/auth/logout$'){return @{ok=$true}}
 throw 'Unexpected fixture endpoint'
}
$output=& $checker
if($global:punchCheckFixture.mappingCalls -ne 0 -or $global:punchCheckFixture.calls -ne 7){throw 'Read-only mode unexpectedly mapped punches or omitted an endpoint'}
if(($output -join "`n").Contains('Fixture-not-real-password!')){throw 'Password leaked in console output'}
$output=& $checker -MapNovember
if($global:punchCheckFixture.mappingCalls -ne 2 -or $global:punchCheckFixture.calls -ne 18){throw 'Explicit mapping must check both units once'}
if(($output -join "`n").Contains('Fixture-not-real-password!')){throw 'Password leaked in console output'}
Write-Output 'PASS: masked console login, fresh connections, all status calls, explicit November mapping only, logout and no password output. Fixture only; no server contacted.'
