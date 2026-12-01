param([string]$ServerUrl='http://127.0.0.1:8093',[switch]$MapNovember)
$ErrorActionPreference='Stop'
$credential=Get-Credential -Message 'HRMS Developer/SuperAdmin login for HO and ASSM punch verification (not Windows/SQL login)'
if(!$credential){throw 'Login cancelled.'}
$session=New-Object Microsoft.PowerShell.Commands.WebRequestSession
$body=@{username=$credential.UserName;password=$credential.GetNetworkCredential().Password;portal='admin'}|ConvertTo-Json
$user=Invoke-RestMethod ($ServerUrl+'/api/auth/login') -Method Post -ContentType 'application/json' -Body $body -WebSession $session
$body=$null;$credential=$null
try{
 foreach($unit in @('akshara_ho','adisankara')){
  if($MapNovember){
   $preview=Invoke-RestMethod ($ServerUrl+'/api/punches/remap?workspace='+$unit+'&month=2026-11') -WebSession $session
   $request=@{month='2026-11';preview_version=$preview.preview_version;confirmed=$true}|ConvertTo-Json
   $mapped=Invoke-RestMethod ($ServerUrl+'/api/punches/remap?workspace='+$unit) -Method Post -ContentType 'application/json' -Body $request -Headers @{'x-hrms-request'='1'} -WebSession $session
   Write-Output ($unit+' November exact unique ID mapping: '+($mapped|ConvertTo-Json -Compress))
  }
  foreach($month in @('2026-11','2026-12')){
   $status=Invoke-RestMethod ($ServerUrl+'/api/punch-status?workspace='+$unit+'&month='+$month) -WebSession $session
   $status|ConvertTo-Json -Depth 8
  }
 }
 Write-Output 'Counts describe this server only. Review held/shared IDs and incomplete device/source reads. Mapping does not mark Present/Absent or approve payroll.'
}finally{try{Invoke-RestMethod ($ServerUrl+'/api/auth/logout') -Method Post -ContentType 'application/json' -Body '{}' -Headers @{'x-hrms-request'='1'} -WebSession $session|Out-Null}catch{}}
