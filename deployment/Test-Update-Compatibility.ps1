param([Parameter(Mandatory=$true)][string]$Package,[string]$ScratchRoot=$env:TEMP)
$ErrorActionPreference='Stop'
$fixture=Join-Path $ScratchRoot ('hrms-compat-test-'+[guid]::NewGuid().ToString('N'))
$root=Join-Path $fixture 'installed';$prior=Join-Path $fixture 'prior';$new=Join-Path $fixture 'new'
foreach($path in @('installed\app\dist','installed\private','installed\runtime\node','prior\app\dist','new\app\dist')){New-Item -ItemType Directory -Path (Join-Path $fixture $path) -Force|Out-Null}
Set-Content -LiteralPath (Join-Path $root 'app\.env') -Value 'PRESERVE_TEST=YES'
Set-Content -LiteralPath (Join-Path $root 'runtime\node\node.exe') -Value 'Fixture only, never executed'
Set-Content -LiteralPath (Join-Path $root 'private\server.json') -Value '{"app_port":14016,"receiver_port":14017}'
Set-Content -LiteralPath (Join-Path $root 'RELEASE-MANIFEST.json') -Value '{"files":[]}'
Set-Content -LiteralPath (Join-Path $root 'Start-Server.ps1') -Value 'Write-Output "Fixture start only"'
Set-Content -LiteralPath (Join-Path $root 'Backup-New-App.ps1') -Value 'Set-Content -LiteralPath (Join-Path $PSScriptRoot "backup-marker") -Value "Backup called"'
$relative='app/dist/index.html'
Set-Content -LiteralPath (Join-Path $prior $relative) -Value '<html>Known deployed release</html>'
Copy-Item -LiteralPath (Join-Path $prior $relative) -Destination (Join-Path $root $relative)
$oldHash=(Get-FileHash -LiteralPath (Join-Path $prior $relative)).Hash.ToLowerInvariant()
Set-Content -LiteralPath (Join-Path $new $relative) -Value '<html>New release</html>'
$newFile=Get-Item -LiteralPath (Join-Path $new $relative)
$newHash=(Get-FileHash -LiteralPath $newFile.FullName).Hash.ToLowerInvariant()
@{files=@(@{file=$relative;sha256=$oldHash})}|ConvertTo-Json -Depth 5|Set-Content -LiteralPath (Join-Path $prior 'UPDATE-MANIFEST.json')
@{files=@(@{file=$relative;sha256=$newHash;bytes=$newFile.Length;previous_sha256=$null;accepted_previous_sha256=@()})}|ConvertTo-Json -Depth 5|Set-Content -LiteralPath (Join-Path $new 'UPDATE-MANIFEST.json')
foreach($script in @('Apply-Update.ps1','Update-Using-Nov30.ps1')){Copy-Item -LiteralPath (Join-Path $Package $script) -Destination (Join-Path $new $script)}
function Get-NetTCPConnection { [CmdletBinding()]param([int]$LocalPort,[string]$State);return @() }
function Invoke-RestMethod { param([string]$Uri);if($Uri -ne 'http://127.0.0.1:14016/api/health'){throw 'Unexpected fixture request'};return @{status='ok'} }
function Must-Reject([scriptblock]$Action){$blocked=$false;try{& $Action}catch{$blocked=$true};if(!$blocked){throw 'Expected integrity rejection did not occur'}}
$apply=Join-Path $new 'Apply-Update.ps1';$wrapper=Join-Path $new 'Update-Using-Nov30.ps1'
Must-Reject {& $apply -ServerRoot $root -CheckOnly}
& $wrapper -ServerRoot $root -PreviousPackage $prior -CheckOnly
if((Get-FileHash -LiteralPath (Join-Path $root $relative)).Hash -ne $oldHash -or (Test-Path -LiteralPath (Join-Path $root 'backup-marker'))){throw 'CheckOnly mutated the fixture'}
& $wrapper -ServerRoot $root -PreviousPackage $prior
if((Get-FileHash -LiteralPath (Join-Path $root $relative)).Hash -ne $newHash -or !(Test-Path -LiteralPath (Join-Path $root 'backup-marker'))){throw 'Update or backup verification failed'}
if((Get-Content -LiteralPath (Join-Path $root 'app\.env') -Raw).Trim() -ne 'PRESERVE_TEST=YES'){throw 'Preserved settings changed'}
& $wrapper -ServerRoot $root -PreviousPackage $prior
Add-Content -LiteralPath (Join-Path $root $relative) -Value 'Unexpected installed edit'
Must-Reject {& $wrapper -ServerRoot $root -PreviousPackage $prior -CheckOnly}
Copy-Item -LiteralPath (Join-Path $new $relative) -Destination (Join-Path $root $relative) -Force
Add-Content -LiteralPath (Join-Path $prior $relative) -Value 'Tampered prior package'
Must-Reject {& $wrapper -ServerRoot $root -PreviousPackage $prior -CheckOnly}
Write-Output 'PASS: verified previous release compatibility, read-only preflight, backup, preserved settings, idempotency, installed-edit rejection and prior-package tamper rejection. No real application was started.'
