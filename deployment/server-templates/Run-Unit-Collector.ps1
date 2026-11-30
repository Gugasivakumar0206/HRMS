param([switch]$TestOnly)
$ErrorActionPreference='Stop';$root=$PSScriptRoot;$state=Join-Path $root 'collectors\state';New-Item -ItemType Directory -Path $state -Force|Out-Null
$lock=$null
try{
 $lock=[IO.File]::Open((Join-Path $state 'windows-collector.lock'),[IO.FileMode]::OpenOrCreate,[IO.FileAccess]::ReadWrite,[IO.FileShare]::None)
 $marker=Join-Path $state 'collector.lock'
 if(Test-Path -LiteralPath $marker){$owner=Get-Content -LiteralPath $marker -Raw|ConvertFrom-Json;if(Get-Process -Id $owner.pid -ErrorAction SilentlyContinue){throw 'Existing collector process is still active. No lock removed.'};Remove-Item -LiteralPath $marker}
 $arguments=@('--max-old-space-size=256','--max-semi-space-size=2',(Join-Path $root 'app\collector\Tenant-Collector.mjs'),(Join-Path $root 'collectors\tenant-collectors.json'));if($TestOnly){$arguments+='--test'}
 & (Join-Path $root 'runtime\node\node.exe') @arguments
 if($LASTEXITCODE -ne 0){throw 'One or more unit sources need review; inspect collectors/state/status.json. Successful units were retained.'}
}finally{if($lock){$lock.Dispose()}}
