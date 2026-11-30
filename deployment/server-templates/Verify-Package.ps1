$ErrorActionPreference='Stop'
& (Join-Path $PSScriptRoot 'runtime\node\node.exe') (Join-Path $PSScriptRoot 'deploy\verify-package.mjs')
if($LASTEXITCODE -ne 0){throw 'Package integrity failed. Do not install this copy.'}
