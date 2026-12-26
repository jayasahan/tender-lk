# Optional Windows Local PROMISe Crawler (`scripts/windows/`)

Your Windows PC is **never required** for mobile crawling or normal Tender LK usage. This optional local package lets your Windows computer automatically crawl `https://www.promise.lk/` over your normal Sri Lankan broadband connection whenever your PC is on, with startup catch-up.

## Included Scripts

| File | Purpose |
| --- | --- |
| `scripts/local-crawl.ts` | Shared TypeScript PROMISe crawler using `src/lib/crawlerCore.ts`, conservative rate limits, pagination, Sinhala/Tamil/English UTF-8 preservation, deduplication & optional PR sync |
| `scripts/windows/install-windows-crawler.ps1` | Clones/updates `jayasahan/tender-lk`, runs `npm ci`, and executes a dry-run check |
| `scripts/windows/run-promise-crawl.ps1` | Manual **Run Now** & Task Scheduler wrapper with daily log files under `logs/` |
| `scripts/windows/register-task-scheduler.ps1` | Registers Task Scheduler runs at **08:00, 12:00, 18:00 `Asia/Colombo`** + **AtLogOn** startup catch-up (`StartWhenAvailable`) |
| `scripts/windows/uninstall-task-scheduler.ps1` | Cleanly removes the scheduled task |

## Prerequisites on Your Windows PC

- **Node.js 22+** (`https://nodejs.org/`)
- **Git for Windows** (`https://git-scm.com/`)
- *(Optional, for automated GitHub PR sync)* **GitHub CLI (`gh`)** signed in via `gh auth login`

## One-Time Installation (Run on Your Windows PC)

Open **PowerShell** on your Windows computer:

```powershell
git clone https://github.com/jayasahan/tender-lk.git "$env:USERPROFILE\TenderLK-Crawler"
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\TenderLK-Crawler\scripts\windows\install-windows-crawler.ps1"
```

## Manual Run Now

```powershell
# Local crawl only (updates public/data/tenders.json locally):
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\TenderLK-Crawler\scripts\windows\run-promise-crawl.ps1"

# Crawl + open a reviewable GitHub Pull Request (requires gh auth login):
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\TenderLK-Crawler\scripts\windows\run-promise-crawl.ps1" -SyncPullRequest
```

## Optional 3× Daily Windows Task Scheduler Setup

```powershell
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\TenderLK-Crawler\scripts\windows\register-task-scheduler.ps1" -SyncPullRequest
```

To remove the scheduled task later:

```powershell
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\TenderLK-Crawler\scripts\windows\uninstall-task-scheduler.ps1"
```

> **Note:** Because Tender LK v1.1 was developed in a remote Linux Antigravity environment, these PowerShell scripts are provided as a ready-to-install package for you to execute on your Windows machine.
