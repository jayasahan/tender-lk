<#
.SYNOPSIS
  Registers optional Windows Task Scheduler triggers at 08:00, 12:00, and 18:00 Asia/Colombo
  plus startup/logon catch-up (StartWhenAvailable enabled).
#>
param(
  [string]$InstallDir = "$env:USERPROFILE\TenderLK-Crawler",
  [switch]$SyncPullRequest
)

$ErrorActionPreference = "Stop"
$ScriptPath = Join-Path $InstallDir "scripts\windows\run-promise-crawl.ps1"
if (-not (Test-Path $ScriptPath)) {
  Write-Error "Run install-windows-crawler.ps1 first. Missing: $ScriptPath"
}

$ExtraArgs = if ($SyncPullRequest) { " -SyncPullRequest" } else { "" }
$Action = New-ScheduledTaskAction `
  -Execute "powershell.exe" `
  -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$ScriptPath`" -InstallDir `"$InstallDir`"$ExtraArgs"

$Triggers = @(
  (New-ScheduledTaskTrigger -Daily -At "08:00AM"),
  (New-ScheduledTaskTrigger -Daily -At "12:00PM"),
  (New-ScheduledTaskTrigger -Daily -At "06:00PM"),
  (New-ScheduledTaskTrigger -AtLogOn)
)

$Settings = New-ScheduledTaskSettingsSet `
  -StartWhenAvailable `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit (New-TimeSpan -Minutes 15)

Register-ScheduledTask `
  -TaskName "TenderLK-PROMISe-LocalCrawler" `
  -Action $Action `
  -Trigger $Triggers `
  -Settings $Settings `
  -Description "Optional Tender LK local Sri Lanka PROMISe crawler (08:00, 12:00, 18:00 LKT + logon catch-up)." `
  -Force | Out-Null

Write-Host "Registered Windows Task Scheduler job: TenderLK-PROMISe-LocalCrawler (08:00, 12:00, 18:00 + startup catch-up)." -ForegroundColor Green
