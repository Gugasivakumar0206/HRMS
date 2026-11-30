param([string]$PythonPath='D:\AksharaHRMS-Test\runtime\python\python.exe',[switch]$Unattended)
$ErrorActionPreference='Stop'
if(-not(Test-Path -LiteralPath $PythonPath)){throw 'Python runtime missing. Set -PythonPath to the existing server runtime.'}
$name='AksharaReact-HO-PunchFetch'
if(Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue){throw 'Task exists. Review it before replacing it.'}
$identity=[Security.Principal.WindowsIdentity]::GetCurrent().Name;$credential=$null
if($Unattended){$credential=Get-Credential -UserName $identity -Message 'Windows account allowed to read the HO tenant file';if(-not $credential){throw 'Task account required.'};$identity=$credential.UserName}
$acl=New-Object Security.AccessControl.DirectorySecurity;$acl.SetAccessRuleProtection($true,$false)
foreach($person in @($identity,[Security.Principal.WindowsIdentity]::GetCurrent().Name,'NT AUTHORITY\SYSTEM','BUILTIN\Administrators')|Select-Object -Unique){$acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule($person,'FullControl','ContainerInherit,ObjectInherit','None','Allow')))}
Set-Acl -LiteralPath $PSScriptRoot -AclObject $acl
$action=New-ScheduledTaskAction -Execute $PythonPath -Argument ('"'+(Join-Path $PSScriptRoot 'Collect-HO.py')+'" --config "'+(Join-Path $PSScriptRoot 'collector.local.json')+'"') -WorkingDirectory $PSScriptRoot
$trigger=New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 5)
$settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 4)
if($Unattended){Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Settings $settings -User $identity -Password $credential.GetNetworkCredential().Password -RunLevel Limited|Out-Null}else{Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Settings $settings -Principal (New-ScheduledTaskPrincipal -UserId $identity -LogonType Interactive -RunLevel Limited)|Out-Null}
Start-ScheduledTask -TaskName $name
Write-Output 'HO collector scheduled every five minutes. Confirm status.json and React contact/latest source time. Existing source collectors are unchanged.'
