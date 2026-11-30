param([ValidateSet('ASSM','VeemBackup')][string]$RunOn='VeemBackup')
$ErrorActionPreference='Continue'
Write-Output ('Host: '+$env:COMPUTERNAME)
Write-Output 'Read-only network checks; no SQL, firewall or collector configuration changes.'
ipconfig
if($RunOn -eq 'ASSM'){
 Test-NetConnection 192.168.2.16 -Port 8090 | Select-Object ComputerName,RemotePort,SourceAddress,TcpTestSucceeded
 Test-NetConnection 192.168.31.55 -Port 4017 | Select-Object ComputerName,RemotePort,SourceAddress,TcpTestSucceeded
}else{
 Test-NetConnection 192.168.6.200 -Port 1433 | Select-Object ComputerName,RemotePort,SourceAddress,TcpTestSucceeded
 Test-NetConnection 192.168.31.55 -Port 4017 | Select-Object ComputerName,RemotePort,SourceAddress,TcpTestSucceeded
}
Write-Output '1433 failure can also mean a different SQL port/instance; it does not by itself prove the hosts have no route.'
Write-Output '8090 tests the previously used Veem HRMS web port only. It is not the new Node punch receiver.'
