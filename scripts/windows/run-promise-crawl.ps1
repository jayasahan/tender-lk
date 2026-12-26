<#
.SYNOPSIS
  Runs the optional Tender LK Windows PROMISe local crawler (Manual Run Now or Task Scheduler).
#>
param(
  [string]$InstallDir = "$env:USERPROFILE\TenderLK-Crawler",
  [switch]$SyncPullRequest
)

$ErrorActionPreference = "Stop"
$LogDir = Join-Path $InstallDir "logs"
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
$LogFile = Join-Path $LogDir ("crawl-" + (Get-Date -Format "yyyy-MM-dd") + ".log")

Push-Location $InstallDir
try {
  "[$(Get-Date -Format o)] Starting Tender LK Windows PROMISe crawl" | Tee-Object -FilePath $LogFile -Append
  git checkout main | Out-Null
  git pull --ff-only origin main 2>&1 | Tee-Object -FilePath $LogFile -Append

  $argsList = @("tsx", "scripts/local-crawl.ts")
  if ($SyncPullRequest) { $argsList += "--sync-pr" }

  & npx @argsList 2>&1 | Tee-Object -FilePath $LogFile -Append
  "[$(Get-Date -Format o)] Completed Tender LK Windows crawl" | Tee-Object -FilePath $LogFile -Append
} finally {
  Pop-Location
}
