# Scheduled Cloud Automations (`Asia/Colombo`)

Tender LK executes unattended remote procurement synchronization **three times daily** in Sri Lanka Time (`Asia/Colombo`, UTC+05:30, no DST) without requiring your personal computer to remain powered on and at **$0.00/month**.

## 1. Active Unattended Cloud Automation — GitHub Actions (Verified Live)

**Workflow:** `.github/workflows/scheduled-sync.yml`

| Colombo Slot (LKT) | UTC Cron | Trigger Label |
| --- | --- | --- |
| **08:00 AM LKT** (Morning Digest) | `30 2 * * *` | `scheduled-morning` |
| **12:00 PM LKT** (Midday Digest) | `30 6 * * *` | `scheduled-midday` |
| **06:00 PM LKT** (Evening Digest) | `30 12 * * *` | `scheduled-evening` |

### What Each Unattended Run Executes
1. Checks out `jayasahan/tender-lk` (`main`) on a fresh remote Ubuntu runner.
2. Runs deterministic `npx tsx scripts/ingest.ts --trigger=scheduled-<slot>`:
   - Queries official sources (`promise-lk`, `treasury-lk` + PDF parsing, `worldbank-lk` REST API).
   - Deduplicates, detects amendments/deadline shifts, updates grounded summaries only for new/changed `contentHash` records, and builds the Colombo digest.
   - Preserves the previous dataset if any or all upstream sources are unreachable.
3. Runs `npm run validate:data` (schema integrity, zero fixtures, zero secrets).
4. Commits and pushes `public/data/` to `main` if changes occurred.
5. Automatically chains `.github/workflows/deploy-pages.yml` (`workflow_call`) so `https://jayasahan.github.io/tender-lk/` reflects the updated dataset within ~60 seconds.

### Manual Trigger Anytime
- Via GitHub Actions UI → **Scheduled Sri Lanka Procurement Sync** → **Run workflow**.
- Via CLI: `gh workflow run scheduled-sync.yml -R jayasahan/tender-lk -f slot=scheduled-morning`

## 2. Optional Antigravity Agent Cloud Automation (`/schedule`)

During deployment setup, creating Antigravity remote cron triggers programmatically via `create_trigger` returned an account-level OAuth precondition error (`no valid offline grant for OAuth client`). Because of that account grant restriction, GitHub Actions was configured and verified live as the primary unattended 3× daily zero-cost scheduler.

If you later authorize offline background grants in Antigravity, you can optionally layer Antigravity Gemini narrative summaries on top using `/schedule` with `CRON_TZ=Asia/Colombo 0 8,12,18 * * *` and this self-contained prompt:

> Run `cd /home/antigravity/jayasahan/tender-lk && git pull --ff-only origin main && npx tsx scripts/ingest.ts --trigger=scheduled-morning`. Only if `pendingAiEnrichmentIds` is non-empty, generate strictly source-grounded Gemini summaries for those delta tenders into `/tmp/patch.json` and run `npx tsx scripts/apply-ai-summaries.ts /tmp/patch.json && rm -f /tmp/patch.json`. Validate with `npm run validate:data`, commit `public/data`, and push to `origin main`.
