param([switch]$CheckOnly,[string]$ServerRoot='D:\Akshara-HRMS-Full-Server-20261123',[string]$PreviousPackage='D:\Akshara-HRMS-Attendance-Register-Update-20261130')
$ErrorActionPreference='Stop'
& (Join-Path $PSScriptRoot 'Apply-Update.ps1') -ServerRoot $ServerRoot -PreviousPackage $PreviousPackage -CheckOnly:$CheckOnly
