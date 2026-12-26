<#
.SYNOPSIS
  Installs the optional Tender LK Windows Local PROMISe Crawler.
  Uses your normal Sri Lankan internet connection. Zero paid infrastructure.
#>
param(
  [string]$InstallDir = "$env:USERPROFILE\TenderLK-Crawler"
)

$ErrorActionPreference = "Stop"
Write-Host "=== Tender LK Windows Local PROMISe Crawler Installer ===" -ForegroundColor Green

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Error "Node.js 22+ is required. Install from https://nodejs.org/ and re-run."
}
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Write-Error "Git is required. Install from https://git-scm.com/ and re-run."
}

if (Test-Path $InstallDir) {
  Write-Host "Updating existing installation at $InstallDir..."
  Push-Location $InstallDir
  git fetch origin main
  git checkout main
  git pull --ff-only origin main
} else {
  Write-Host "Cloning https://github.com/jayasahan/tender-lk.git into $InstallDir..."
  git clone https://github.com/jayasahan/tender-lk.git $InstallDir
  Push-Location $InstallDir
}

Write-Host "Installing locked npm dependencies..."
npm ci

Write-Host "Running dry-run verification against PROMISe..."
npx tsx scripts/local-crawl.ts --dry-run

Pop-Location
Write-Host "`nInstallation complete!" -ForegroundColor Green
Write-Host "Manual run:  powershell -ExecutionPolicy Bypass -File `"$InstallDir\scripts\windows\run-promise-crawl.ps1`""
Write-Host "Schedule 3x: powershell -ExecutionPolicy Bypass -File `"$InstallDir\scripts\windows\register-task-scheduler.ps1`""
