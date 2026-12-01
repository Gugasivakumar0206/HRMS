param([string]$ServerUrl='http://127.0.0.1:8093',[switch]$MapNovember,[string]$Username='superadmin')
$ErrorActionPreference='Stop'
$password=Read-Host ('HRMS password for '+$Username) -AsSecureString
$credential=[PSCredential]::new($Username,$password)
$session=New-Object Microsoft.PowerShell.Commands.WebRequestSession
$body=@{username=$credential.UserName;password=$credential.GetNetworkCredential().Password;portal='admin'}|ConvertTo-Json
$originalExpectContinue=[Net.ServicePointManager]::Expect100Continue
$user=$null
try{
[Net.ServicePointManager]::Expect100Continue=$false
$user=Invoke-RestMethod ($ServerUrl+'/api/auth/login') -Method Post -ContentType 'application/json; charset=utf-8' -Body $body -WebSession $session -DisableKeepAlive -TimeoutSec 60
$body=$null;$credential=$null;$password=$null
 if($user.role -notin @('Developer','SuperAdmin')){throw 'Use a Developer or SuperAdmin login to check both units.'}
 $approval=Invoke-RestMethod ($ServerUrl+'/api/workflow/records?workspace=akshara_ho&area=hr&module=ho-workbook-import&page=1') -WebSession $session -DisableKeepAlive -TimeoutSec 60
 $source=$approval.items|Where-Object { [int]$_.id -eq 783 }|Select-Object -First 1
 if($source){Write-Output ('HO source request #783: '+$source.status)}
 if($source -and $source.status -ne 'Approved'){Write-Output 'Source changes are not approved yet; mapping uses existing approved profile IDs only.'}
 foreach($unit in @('akshara_ho','adisankara')){
  if($MapNovember){
   $preview=Invoke-RestMethod ($ServerUrl+'/api/punches/remap?workspace='+$unit+'&month=2026-11') -WebSession $session -DisableKeepAlive -TimeoutSec 60
   $request=@{month='2026-11';preview_version=$preview.preview_version;confirmed=$true}|ConvertTo-Json
   $mapped=Invoke-RestMethod ($ServerUrl+'/api/punches/remap?workspace='+$unit) -Method Post -ContentType 'application/json; charset=utf-8' -Body $request -Headers @{'x-hrms-request'='1'} -WebSession $session -DisableKeepAlive -TimeoutSec 60
   Write-Output ($unit+' November exact unique ID mapping: '+($mapped|ConvertTo-Json -Compress))
  }
  foreach($month in @('2026-11','2026-12')){
   $status=Invoke-RestMethod ($ServerUrl+'/api/punch-status?workspace='+$unit+'&month='+$month) -WebSession $session -DisableKeepAlive -TimeoutSec 60
   $status|ConvertTo-Json -Depth 8
  }
 }
 Write-Output 'Counts describe this server only. Review held/shared IDs and incomplete device/source reads. Mapping does not mark Present/Absent or approve payroll.'
}finally{
 if($user){try{Invoke-RestMethod ($ServerUrl+'/api/auth/logout') -Method Post -ContentType 'application/json; charset=utf-8' -Body '{}' -Headers @{'x-hrms-request'='1'} -WebSession $session -DisableKeepAlive -TimeoutSec 60|Out-Null}catch{}}
 [Net.ServicePointManager]::Expect100Continue=$originalExpectContinue
 $body=$null;$credential=$null;$password=$null
}
