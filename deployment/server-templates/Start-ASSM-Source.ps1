param([switch]$UseSqlLogin,[switch]$Unattended)
$ErrorActionPreference='Stop'
$root=$PSScriptRoot;$configPath=Join-Path $root 'collector.local.json'
if(!([Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() | ForEach-Object {$_.GetIPProperties().UnicastAddresses} | Where-Object {$_.Address.ToString() -eq '192.168.6.200'})){throw 'Run this private package on ASSM SQL server 192.168.6.200, not the laptop or VeemBackup.'}
$config=Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json
if($config.sql_server -ne '(local)' -or $config.sql_database -ne 'PrimeERP_ASSM'){throw 'Source must remain local PrimeERP_ASSM.'}
if($UseSqlLogin){
 $credential=Get-Credential -Message 'Approved read-only SQL login for local PrimeERP_ASSM (not a chat password)'
 if(!$credential){throw 'SQL credential not provided.'}
 $credential | Export-Clixml -LiteralPath (Join-Path $root 'sql-credential.xml')
 $config.sql_credential_file='sql-credential.xml'
 [IO.File]::WriteAllText($configPath,($config|ConvertTo-Json -Depth 10),(New-Object Text.UTF8Encoding($false)))
}
& (Join-Path $root 'Collect-ASSM.ps1') -ConfigPath $configPath -ReceiverOnly
& (Join-Path $root 'Collect-ASSM.ps1') -ConfigPath $configPath -TestConnectionOnly
& (Join-Path $root 'Collect-ASSM.ps1') -ConfigPath $configPath
# Only this specifically named review collector is installed. Vendor/Prime tasks are untouched.
$name='AksharaReact-ASSM-LocalReview-20261124'
$arguments='-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File "'+(Join-Path $root 'Collect-ASSM.ps1')+'" -ConfigPath "'+$configPath+'"'
$identity=[Security.Principal.WindowsIdentity]::GetCurrent().Name
$acl=New-Object Security.AccessControl.DirectorySecurity;$acl.SetAccessRuleProtection($true,$false)
foreach($account in @($identity,'NT AUTHORITY\SYSTEM','BUILTIN\Administrators')){$acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule($account,'FullControl','ContainerInherit,ObjectInherit','None','Allow')))}
Set-Acl -LiteralPath $root -AclObject $acl
# Task Scheduler COM also works on older ASSM Windows versions without ScheduledTasks cmdlets.
$scheduler=New-Object -ComObject 'Schedule.Service';$scheduler.Connect();$taskFolder=$scheduler.GetFolder('\')
$existing=$null;try{$existing=$taskFolder.GetTask($name)}catch{}
if($existing){if($existing.Definition.Actions.Item(1).Arguments -ne $arguments){throw 'An existing review task points to another folder. No task was replaced.'};$existing.Run($null)|Out-Null;Write-Output 'Existing matching five-minute task retained.';return}
$definition=$scheduler.NewTask(0);$definition.RegistrationInfo.Description='Read-only local PrimeERP_ASSM to pinned Akshara React receiver every five minutes'
$definition.Settings.Enabled=$true;$definition.Settings.StartWhenAvailable=$true;$definition.Settings.MultipleInstances=2;$definition.Settings.ExecutionTimeLimit='PT4M'
$trigger=$definition.Triggers.Create(1);$trigger.StartBoundary=(Get-Date).AddMinutes(5).ToString('s');$trigger.Enabled=$true;$trigger.Repetition.Interval='PT5M'
$action=$definition.Actions.Create(0);$action.Path=Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe';$action.Arguments=$arguments;$action.WorkingDirectory=$root
$definition.Principal.UserId=$identity;$definition.Principal.RunLevel=0
if($Unattended){$runAs=Get-Credential -UserName $identity -Message 'This same Windows account for unattended five-minute collection';if(!$runAs -or $runAs.UserName -ne $identity){throw 'Use the current Windows identity so its protected SQL credential remains decryptable.'};$definition.Principal.LogonType=1;$taskFolder.RegisterTaskDefinition($name,$definition,2,$identity,$runAs.GetNetworkCredential().Password,1)|Out-Null}
else{$definition.Principal.LogonType=3;$taskFolder.RegisterTaskDefinition($name,$definition,2,$identity,$null,3)|Out-Null}
Write-Output 'ASSM first source read delivered; five-minute review collector installed. Interactive mode needs this Windows account logged in; use -Unattended for logout-safe collection.'
