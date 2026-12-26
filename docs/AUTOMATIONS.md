# Scheduled Cloud Automations (`Asia/Colombo`)

Tender LK uses **persistent Antigravity Cloud Automations** included with Google AI Pro so synchronization executes unattended remotely even when your personal computer is completely powered off.

## Schedule

- **Timezone:** `Asia/Colombo` (UTC+05:30)
- **Daily Slots:**
  - **08:00 AM LKT** — Morning Digest (`0 8 * * *`)
  - **12:00 PM LKT** — Midday Digest (`0 12 * * *`)
  - **06:00 PM LKT** — Evening Digest (`0 18 * * *`)
- **Cron Equivalent:** `CRON_TZ=Asia/Colombo 0 8,12,18 * * *`

## Unattended Run Procedure

Each scheduled cloud automation starts a fresh remote agent session and executes a minimal, deterministic, low-quota workflow:

1. Clone or pull `jayasahan/tender-lk` (`main`) and run `npm ci`.
2. Execute `npx tsx scripts/ingest.ts --trigger=scheduled-<slot>` to deterministically fetch updates, parse new PDFs, deduplicate, detect amendments, and refresh `digests.json` & `sync-status.json`.
3. Inspect the stdout `pendingAiEnrichmentIds` list. **Only if new or changed tenders were detected**, generate concise, strictly source-grounded Gemini summaries for those delta tenders and merge them via `npx tsx scripts/apply-ai-summaries.ts`.
4. Run `npm run validate:data` to verify schema integrity, zero fixtures, and zero secrets.
5. If `git status --porcelain public/data` has changes, commit and push `public/data/` to `main`.
6. GitHub Actions (`deploy-pages.yml`) automatically rebuilds and publishes the updated dataset to `https://jayasahan.github.io/tender-lk/` within ~45 seconds.
7. Exit cleanly and report sync counts, source health, and any errors.

## Quota Efficiency & Failure Handling

- **Zero Code Rewriting:** The recurring prompt instructs the agent to invoke deterministic repository scripts only — never redesigning or modifying application source code.
- **Graceful Delay/Missed Runs:** Because `ingest.ts` is incremental and idempotent, a delayed or missed run automatically catches up on the next slot without duplicating records.
- **Outage Resilience:** If `promise.lk` or any upstream source fails, the previous dataset remains live on GitHub Pages and the failure is logged transparently in `sync-status.json`.
