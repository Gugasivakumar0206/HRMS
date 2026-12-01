param(
 [string]$NodePath = ''
)
$ErrorActionPreference = 'Stop'
if (!$NodePath) {
 $availableNode = Get-Command node.exe -ErrorAction SilentlyContinue
 if ($availableNode) { $NodePath = $availableNode.Source }
 else {
  $bundledNode = Get-ChildItem -Path 'C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.*\dependencies\node\bin\node.exe' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if (!$bundledNode) { throw 'Node.js is missing. Install Node.js 24 or supply -NodePath with its executable path.' }
  $NodePath = $bundledNode.FullName
 }
}
if (!(Test-Path -LiteralPath $NodePath)) { throw 'The selected Node.js executable does not exist.' }
$projectPath = $PSScriptRoot
$mysqlPath = 'D:\Akshara-HRMS-Local\mysql-8.4.13-winx64\bin\mysqld.exe'
$logPath = Join-Path $projectPath 'var'
New-Item -ItemType Directory -Path $logPath -Force | Out-Null
function Test-LocalPort([int]$Port) {
 $probe = New-Object Net.Sockets.TcpClient
 try { $pending = $probe.ConnectAsync('127.0.0.1',$Port); return ($pending.Wait(700) -and $probe.Connected) } catch { return $false } finally { $probe.Dispose() }
}
if (!(Test-LocalPort 3316)) {
 if (!(Test-Path -LiteralPath $mysqlPath)) { throw 'Local MySQL runtime is missing.' }
 Start-Process -FilePath $mysqlPath -ArgumentList '--defaults-file=D:/Akshara-HRMS-Local/my.ini','--console' -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logPath 'mysql.log') -RedirectStandardError (Join-Path $logPath 'mysql-error.log')
 for ($attempt=0; $attempt -lt 15 -and !(Test-LocalPort 3316); $attempt++) { Start-Sleep -Milliseconds 500 }
 if (!(Test-LocalPort 3316)) { throw 'MySQL did not start. Check var/mysql-error.log.' }
}
if (!(Test-LocalPort 4016)) {
 Start-Process -FilePath $NodePath -ArgumentList '--max-old-space-size=384','--max-semi-space-size=4','server/index.mjs' -WorkingDirectory $projectPath -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logPath 'api.log') -RedirectStandardError (Join-Path $logPath 'api-error.log')
}
for ($attempt=0; $attempt -lt 15 -and !(Test-LocalPort 4016); $attempt++) { Start-Sleep -Milliseconds 500 }
$result = Invoke-RestMethod 'http://127.0.0.1:4016/api/health'
if ($result.status -ne 'ok') { throw 'Local HRMS health check failed.' }
$receiverConfig=Join-Path $projectPath 'var\sync-private\receiver.json'
if(Test-Path -LiteralPath $receiverConfig){
 $receiver=Get-Content -LiteralPath $receiverConfig -Raw | ConvertFrom-Json
 if(!(Test-LocalPort ([int]$receiver.port))){
  Start-Process -FilePath $NodePath -ArgumentList '--max-old-space-size=256','--max-semi-space-size=2','server/punch-receiver.mjs' -WorkingDirectory $projectPath -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logPath 'receiver.log') -RedirectStandardError (Join-Path $logPath 'receiver-error.log')
  for($attempt=0;$attempt -lt 15 -and !(Test-LocalPort ([int]$receiver.port));$attempt++){Start-Sleep -Milliseconds 500}
  if(!(Test-LocalPort ([int]$receiver.port))){throw 'Punch receiver did not start. Check var/receiver-error.log.'}
 }
}
Write-Host 'New interface: http://127.0.0.1:4016'
Write-Host 'Sign in with your existing HRMS account. Editing, saving and approval run here.'
