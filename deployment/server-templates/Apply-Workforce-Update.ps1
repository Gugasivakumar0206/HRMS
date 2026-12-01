param([string]$ServerRoot='D:\Akshara-HRMS-Full-Server-20261123',[switch]$CheckOnly,[string]$PreviousPackage='')
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath($ServerRoot).TrimEnd('\')
$package=$PSScriptRoot
$manifest=Get-Content -LiteralPath (Join-Path $package 'UPDATE-MANIFEST.json') -Raw | ConvertFrom-Json
foreach($required in @('private\server.json','app\.env','runtime\node\node.exe','Start-Server.ps1','Backup-New-App.ps1','RELEASE-MANIFEST.json')){if(!(Test-Path -LiteralPath (Join-Path $root $required))){throw ('Existing installed server file missing: '+$required)}}
function Checked-Path([string]$base,[string]$relative){
 if($relative -notmatch '^(Enable-HO-Direct\.ps1|app/(server/[^/]+\.(mjs|json)|src/[^/]+\.(jsx|js|css)|public/akshara-logo\.png|collector/(vendor/)?[A-Za-z0-9_./-]+\.(py|mjs|ps1|sql|md|txt)|dist/.+|(WORKFORCE-BONUS-GUIDE|HO-ASSM-TRIAL-20261123)\.md))$' -or $relative.Contains('..') -or $relative.Contains('\') -or $relative.Contains(':')){throw 'Unexpected update path.'}
 $value=[IO.Path]::GetFullPath((Join-Path $base $relative));if(!$value.StartsWith($base.TrimEnd('\')+'\',[StringComparison]::OrdinalIgnoreCase)){throw 'Update path escapes root.'};return $value
}
$verifiedPrevious=@{}
if($PreviousPackage){
 $priorRoot=[IO.Path]::GetFullPath($PreviousPackage).TrimEnd('\')
 $prior=Get-Content -LiteralPath (Join-Path $priorRoot 'UPDATE-MANIFEST.json') -Raw | ConvertFrom-Json
 if(!@($prior.files).Count){throw 'Previous release manifest has no files. Nothing changed.'}
 foreach($entry in $prior.files){
  if($verifiedPrevious.ContainsKey($entry.file)){throw 'Duplicate previous release path. Nothing changed.'}
  $priorSource=Checked-Path $priorRoot $entry.file
  if($entry.sha256 -notmatch '^[a-fA-F0-9]{64}$' -or !(Test-Path -LiteralPath $priorSource) -or (Get-FileHash -LiteralPath $priorSource -Algorithm SHA256).Hash -ne $entry.sha256){throw ('Previous release integrity failed. Nothing changed: '+$entry.file)}
  $verifiedPrevious[$entry.file]=([string]$entry.sha256).ToLowerInvariant()
 }
 Write-Output ('Verified previous release: '+$verifiedPrevious.Count+' code files. Only matching file hashes are accepted.')
}
$seen=@{}
foreach($item in $manifest.files){
 if($seen.ContainsKey($item.file)){throw 'Duplicate update path.'};$seen[$item.file]=$true
 $source=Checked-Path $package $item.file;$target=Checked-Path $root $item.file
 if(!(Test-Path -LiteralPath $source) -or (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash -ne $item.sha256){throw ('Update integrity failed: '+$item.file)}
 if(Test-Path -LiteralPath $target){$hash=(Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash;if($hash -ne $item.sha256 -and $hash -ne $item.previous_sha256 -and @($item.accepted_previous_sha256) -notcontains $hash.ToLowerInvariant() -and $verifiedPrevious[$item.file] -ne $hash.ToLowerInvariant()){throw ('Installed code differs from this release. No files changed: '+$item.file)}}
 elseif($item.previous_sha256){throw ('Installed code is missing. No files changed: '+$item.file)}
}
Write-Output ('Verified '+$manifest.files.Count+' code files. Database, uploads, credentials and collector settings/state are excluded.')
if($CheckOnly){Write-Output 'Check only completed; nothing changed.';return}
$marker=Join-Path $root 'private\workforce-update-20261123.json'
$packageHash=(Get-FileHash -LiteralPath (Join-Path $package 'UPDATE-MANIFEST.json') -Algorithm SHA256).Hash
if(Test-Path -LiteralPath $marker){$previous=Get-Content -LiteralPath $marker -Raw | ConvertFrom-Json;if($previous.package_hash -eq $packageHash){Write-Output 'This update is already applied; data is unchanged.';& (Join-Path $root 'Start-Server.ps1');return}}
$settings=Get-Content -LiteralPath (Join-Path $root 'private\server.json') -Raw | ConvertFrom-Json
$node=Join-Path $root 'runtime\node\node.exe'
function Stop-UpdatedProcesses {
 foreach($port in @($settings.app_port,$settings.receiver_port)){
  foreach($listener in @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)){
   $process=Get-CimInstance Win32_Process -Filter ('ProcessId='+$listener.OwningProcess)
   if($process.ExecutablePath -ne $node -or $process.CommandLine -notmatch 'server[/\\](index|punch-receiver)\.mjs'){throw 'Port belongs to another process; refusing to stop it.'}
   Stop-Process -Id $process.ProcessId
  }
 }
}
# Take the existing installation's consistent MySQL backup; never restore the release snapshot.
& (Join-Path $root 'Backup-New-App.ps1')
$backup=Join-Path $root ('backups\workforce-code-'+(Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
New-Item -ItemType Directory -Path $backup | Out-Null
foreach($item in $manifest.files){$target=Checked-Path $root $item.file;if(Test-Path -LiteralPath $target){$saved=Join-Path $backup $item.file;New-Item -ItemType Directory -Path (Split-Path -Parent $saved) -Force | Out-Null;Copy-Item -LiteralPath $target -Destination $saved}}
Copy-Item -LiteralPath (Join-Path $root 'RELEASE-MANIFEST.json') -Destination (Join-Path $backup 'RELEASE-MANIFEST.json')
$stopped=$false
try {
 Stop-UpdatedProcesses;$stopped=$true
 foreach($item in $manifest.files){$target=Checked-Path $root $item.file;New-Item -ItemType Directory -Path (Split-Path -Parent $target) -Force | Out-Null;Copy-Item -LiteralPath (Checked-Path $package $item.file) -Destination $target -Force}
 # Preserve original snapshot metadata, and extend integrity verification for the new code.
 $release=Get-Content -LiteralPath (Join-Path $root 'RELEASE-MANIFEST.json') -Raw | ConvertFrom-Json
 $files=@($release.files | Where-Object { !$seen.ContainsKey($_.file) })
 foreach($item in $manifest.files){$files+= [PSCustomObject]@{file=$item.file;bytes=$item.bytes;sha256=$item.sha256}}
 $release.files=$files
 [IO.File]::WriteAllText((Join-Path $root 'RELEASE-MANIFEST.json'),($release | ConvertTo-Json -Depth 20),(New-Object Text.UTF8Encoding($false)))
 & (Join-Path $root 'Start-Server.ps1')
 $health=Invoke-RestMethod ('http://127.0.0.1:'+$settings.app_port+'/api/health');if($health.status -ne 'ok'){throw 'Updated app did not pass health check.'}
 [IO.File]::WriteAllText($marker,(@{package_hash=$packageHash;applied_at=(Get-Date -Format o);code_backup=$backup} | ConvertTo-Json),(New-Object Text.UTF8Encoding($false)))
 Write-Output ('Update applied. Existing data and HO punch delivery retained. Code backup: '+$backup)
} catch {
 $failure=$_
 if($stopped){try{Stop-UpdatedProcesses;foreach($item in $manifest.files){$saved=Join-Path $backup $item.file;if(Test-Path -LiteralPath $saved){Copy-Item -LiteralPath $saved -Destination (Checked-Path $root $item.file) -Force}};Copy-Item -LiteralPath (Join-Path $backup 'RELEASE-MANIFEST.json') -Destination (Join-Path $root 'RELEASE-MANIFEST.json') -Force;& (Join-Path $root 'Start-Server.ps1');Write-Output 'Previous code restored; database was not restored or replaced.'}catch{Write-Warning ('Code recovery needs review: '+$_.Exception.Message)}}
 throw $failure
}
