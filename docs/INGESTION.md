# Procurement Ingestion Engine (`scripts/`)

## Pipeline Stages (`scripts/ingest.ts`)

1. **Concurrency Lock:** Acquires `.ingest-lock` (with 15-minute stale-lock auto-recovery) to prevent overlapping writes.
2. **State Load:** Reads previous `public/data/tenders.json`, `sync-status.json`, `digests.json`, `amendments.json`, and `ai-summaries.json`, plus cached PDF attachment text extracts so unchanged PDFs are never re-downloaded.
3. **Parallel Isolated Connectors:**
   - `scripts/connectors/promise.ts` — PROMISe e-GP (`promise.lk`, 8s timeout, 1 retry, CAPTCHA-respecting).
   - `scripts/connectors/treasury.ts` — Ministry of Finance (`treasury.gov.lk`, pages 1–5, bounded PDF parsing up to 18 uncached PDFs/run, max 5 MB/PDF).
   - `scripts/connectors/worldbank-lk.ts` — World Bank Sri Lanka API (latest 60 notices + 30 IFBs + 20 REOIs, strictly filtered to `Sri Lanka`).
4. **Resilience & Rate Limiting (`scripts/lib/utils.ts`):**
   - Strict HTTPS + hostname allowlist (`ALLOWED_INGEST_HOSTS`) preventing SSRF.
   - Per-host rate throttling (`>= 350ms` between requests) and exponential backoff with jitter on 5xx/429/network errors.
   - **Outage Preservation:** If any connector fails, existing records from that source remain untouched and are **never** marked cancelled. If all connectors fail, `tenders.json` is preserved intact and only `sync-status.json` records the failed attempt.
5. **Incremental Deduplication & Amendment Detection:**
   - Deterministic canonical `id` (`treasury-<id>`, `wb-<id>`, `promise-<slug>`).
   - SHA-256 `contentHash` across verified source fields.
   - Field-level diff (`detectAmendments`) records deadline extensions, bid opening changes, status updates, and newly attached addendum PDFs.
6. **Grounded Summarization (`scripts/lib/summarizer.ts` & `scripts/apply-ai-summaries.ts`):**
   - Only regenerates summaries when a tender is new or its `contentHash` changed.
   - Emits `pendingAiEnrichmentIds` so Antigravity Cloud Automations can author deeper Gemini insights solely for delta tenders.
7. **Integrity Gate (`scripts/validate-dataset.ts`):**
   - Verifies unique IDs, valid HTTPS official URLs, `isFixture === false`, `Asia/Colombo` timezone, and scans all JSON outputs for secret patterns before commit/deploy.

## CLI Commands

```bash
npm run ingest                                  # Full live sync
npm run ingest:dry                              # Dry-run without modifying public/data
npx tsx scripts/ingest.ts --trigger=scheduled-morning
npx tsx scripts/apply-ai-summaries.ts patch.json
npm run validate:data
```
