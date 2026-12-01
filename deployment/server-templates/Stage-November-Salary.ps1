param([string]$ServerRoot='D:\Akshara-HRMS-Full-Server-20261123',[string]$Username='ho')
$ErrorActionPreference='Stop'
$source=Join-Path $PSScriptRoot 'HO-NOVEMBER-SALARY-20261201.json'
$expected=(Get-Content -LiteralPath (Join-Path $PSScriptRoot 'NOVEMBER-SOURCE.sha256') -Raw).Trim()
if((Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash -ne $expected){throw 'November source hash mismatch. Nothing staged.'}
$app=Join-Path $ServerRoot 'app';$node=Join-Path $ServerRoot 'runtime\node\node.exe'
foreach($file in @($node,(Join-Path $app 'server\stage-november-salary.mjs'))){if(!(Test-Path -LiteralPath $file)){throw ('Apply the November salary code update first. Required file: '+$file)}}
$settings=Get-Content -LiteralPath (Join-Path $ServerRoot 'private\server.json') -Raw|ConvertFrom-Json
$url='http://127.0.0.1:'+([int]$settings.app_port)
$password=Read-Host ('HRMS password for '+$Username+' (submit only; separate SuperAdmin approval follows)') -AsSecureString
$credential=[PSCredential]::new($Username,$password)
$body=@{username=$credential.UserName;password=$credential.GetNetworkCredential().Password;portal='admin'}|ConvertTo-Json
$session=New-Object Microsoft.PowerShell.Commands.WebRequestSession
$originalExpectContinue=[Net.ServicePointManager]::Expect100Continue;$user=$null
try{
 [Net.ServicePointManager]::Expect100Continue=$false
 $user=Invoke-RestMethod ($url+'/api/auth/login') -Method Post -ContentType 'application/json; charset=utf-8' -Body $body -WebSession $session -DisableKeepAlive -TimeoutSec 60
 $body=$null;$credential=$null;$password=$null
 if(!$user.id -or $user.role -notin @('Developer','CompanyAdmin','SuperAdmin')){throw 'HR/Admin login required.'}
 Push-Location -LiteralPath $app
 try{& $node 'server\stage-november-salary.mjs' ([string]$user.id) $source;if($LASTEXITCODE -ne 0){throw 'November source staging failed. No payroll was generated.'}}finally{Pop-Location}
}finally{
 if($user){try{Invoke-RestMethod ($url+'/api/auth/logout') -Method Post -ContentType 'application/json; charset=utf-8' -Body '{}' -Headers @{'x-hrms-request'='1'} -WebSession $session -DisableKeepAlive -TimeoutSec 60|Out-Null}catch{}}
 [Net.ServicePointManager]::Expect100Continue=$originalExpectContinue
 $body=$null;$password=$null;$credential=$null
}
