param([switch]$Unattended,[switch]$UseSqlLogin)
$ErrorActionPreference='Stop'
$configPath=Join-Path $PSScriptRoot 'collector.local.json'
if(-not(Test-Path -LiteralPath $configPath)){throw 'Copy the supplied collector.local.json into this folder first.'}
$identity=[Security.Principal.WindowsIdentity]::GetCurrent().Name
$runAs=$null;if($Unattended){$runAs=Get-Credential -UserName $identity -Message 'Windows account for the five-minute collector task';if(-not $runAs){throw 'Task account was not provided.'};$identity=$runAs.UserName}
if($UseSqlLogin){
 if($Unattended -and $identity -ne [Security.Principal.WindowsIdentity]::GetCurrent().Name){throw 'Run setup as the task account when creating its protected SQL credential.'}
 $sqlCredential=Get-Credential -Message 'Read-only SQL login for PrimeERP_ASSM';if(-not $sqlCredential){throw 'SQL credential was not provided.'}
 $sqlCredential | Export-Clixml -LiteralPath (Join-Path $PSScriptRoot 'sql-credential.xml')
 $configuration=Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json;$configuration.sql_credential_file='sql-credential.xml';$configuration | ConvertTo-Json | Set-Content -LiteralPath $configPath -Encoding UTF8
}
# Restrict the token and spool to the task identity, current installer, SYSTEM and Administrators.
$acl=New-Object Security.AccessControl.DirectorySecurity;$acl.SetAccessRuleProtection($true,$false)
$principals=@($identity,[Security.Principal.WindowsIdentity]::GetCurrent().Name,'NT AUTHORITY\SYSTEM','BUILTIN\Administrators') | Select-Object -Unique
foreach($principal in $principals){$rule=New-Object Security.AccessControl.FileSystemAccessRule($principal,'FullControl','ContainerInherit,ObjectInherit','None','Allow');$acl.AddAccessRule($rule)}
Set-Acl -LiteralPath $PSScriptRoot -AclObject $acl
$executable=Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$arguments='-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File "'+(Join-Path $PSScriptRoot 'Collect-ASSM.ps1')+'" -ConfigPath "'+$configPath+'"'
$action=New-ScheduledTaskAction -Execute $executable -Argument $arguments -WorkingDirectory $PSScriptRoot
$trigger=New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 5)
$settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 4)
$taskName='AksharaReact-ASSM-PunchFetch'
if(Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue){throw 'Task already exists. Review its settings before replacing it.'}
if($Unattended){Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings -User $runAs.UserName -Password $runAs.GetNetworkCredential().Password -RunLevel Limited | Out-Null}else{$principal=New-ScheduledTaskPrincipal -UserId $identity -LogonType Interactive -RunLevel Limited;Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings -Principal $principal | Out-Null}
Start-ScheduledTask -TaskName $taskName
Write-Output ('Installed '+$taskName+' every five minutes. First run requested; check state\status.json and React collector contact status.')
if(-not $Unattended){Write-Output 'Local review mode: the task runs only while this Windows account is logged on. Use -Unattended for operation after logoff.'}
