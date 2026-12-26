# Scheduled Cloud Automations (`Asia/Colombo`)

Tender LK executes unattended remote procurement synchronization **three times daily** in Sri Lanka Time (`Asia/Colombo`, UTC+05:30, no DST) without requiring your personal computer to remain powered on and at **$0.00/month**.

## 1. Active Unattended Cloud Automation — GitHub Actions (Verified Live)

**Workflow:** `.github/workflows/scheduled-sync.yml`

| Colombo Slot (LKT) | UTC Cron | Trigger Label |
| --- | --- | --- |
| **08:00 AM LKT** (Morning Digest) | `30 2 * * *` | `scheduled-morning` (`--slot=all`) |
| **12:00 PM LKT** (Midday Digest) | `30 6 * * *` | `scheduled-midday` (`--slot=all`) |
| **06:00 PM LKT** (Evening Digest) | `30 12 * * *` | `scheduled-evening` (`--slot=all`) |
| **06:30 AM LKT Sun** (Weekly Deep Sweep) | `0 1 * * 0` | `scheduled-weekly` (`--slot=weekly`) |

### What Each Unattended Run Executes
1. Checks out `jayasahan/tender-lk` (`main`) on a fresh remote `ubuntu-latest` runner (`timeout-minutes: 15`).
2. Installs open-source PDF & multilingual OCR tooling: `poppler-utils`, `tesseract-ocr`, `tesseract-ocr-eng`, `tesseract-ocr-sin`, `tesseract-ocr-tam`.
3. Runs `npx tsx scripts/ingest.ts --slot=<tier> --trigger=<trigger> --budget-ms=480000`:
   - Queries all eligible active verified HTTPS connectors in `config/sources.json` (currently 22 active out of 216 registry entries) with concurrency 4, `robots.txt` compliance, `ETag` caching, and per-source circuit breakers (`promise-lk` skipped during cooldown).
   - Runs OCR fallback only when needed, deduplicates across sources with `sourceCitations` + `fieldConflicts`, partitions historical records to `archive-YYYY.json`, and builds `planned.json`, `awards.json`, `sources-coverage.json`, `search-index.json`, and the Colombo digest.
4. Runs `npm run validate:data` (registry invariants, 9×25 matrix, schema integrity, zero fixtures, zero secrets).
5. Commits and pushes `public/data/` to `main` only when changes occurred.
6. Automatically chains `.github/workflows/deploy-pages.yml` (`workflow_call`) so `https://jayasahan.github.io/tender-lk/` reflects the updated dataset within ~60 seconds.

### Manual Trigger Anytime
- Inside the PWA via the **Universal Refresh Menu** using a session-only fine-grained GitHub PAT (`actions: write`).
- Via GitHub Actions UI → **Scheduled Sri Lanka Procurement Sync** → **Run workflow** (`manual`, `scheduled-morning`, `scheduled-midday`, `scheduled-evening`, `scheduled-weekly`, `all`).
- Via CLI: `gh workflow run scheduled-sync.yml -R jayasahan/tender-lk -f slot=manual`

## 2. Optional Antigravity Agent Cloud Automation (`/schedule`)

During deployment setup, creating Antigravity remote cron triggers programmatically via `create_trigger` returned an account-level OAuth precondition error (`no valid offline grant for OAuth client`). Because of that account grant restriction, GitHub Actions was configured and verified live as the primary unattended 3× daily zero-cost scheduler.

If you later authorize offline background grants in Antigravity, you can optionally layer Antigravity Gemini narrative summaries on top using `/schedule` with `CRON_TZ=Asia/Colombo 0 8,12,18 * * *` and this self-contained prompt:

> Run `cd /home/antigravity/jayasahan/tender-lk && git pull --ff-only origin main && npx tsx scripts/ingest.ts --trigger=scheduled-morning`. Only if `pendingAiEnrichmentIds` is non-empty, generate strictly source-grounded Gemini summaries for those delta tenders into `/tmp/patch.json` and run `npx tsx scripts/apply-ai-summaries.ts /tmp/patch.json && rm -f /tmp/patch.json`. Validate with `npm run validate:data`, commit `public/data`, and push to `origin main`.
