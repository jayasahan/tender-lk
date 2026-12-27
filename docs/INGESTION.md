# Multi-Source Procurement Ingestion Engine (`scripts/`)

## Pipeline Stages (`scripts/ingest.ts` — v1.4.0)

1. **Concurrency Lock:** Acquires `.ingest-lock` (with 15-minute stale-lock auto-recovery) to prevent overlapping writes.
2. **Registry & Cache Load:** Reads `config/sources.json` (216 sources), existing `tenders.json`, `archive-YYYY.json`, `planned.json`, `awards.json`, `sources-coverage.json`, `source-http-cache.json`, `digests.json`, `amendments.json`, and `ai-summaries.json`.
3. **Bounded Concurrent Adapters (concurrency = 4):**
   - Selects only `enabled === true && state === "active"` entries matching the current `--slot` (`core`, `regional`, `weekly`, or `all`).
   - Enforces per-source **circuit breakers** (`circuitBreaker.ts`: 12 h cooldown default, 24 h for `promise-lk`).
   - Runs adapters under `scripts/adapters/`: `treasuryAdapter`, `worldbankAdapter` (notices + GPNs + awards), `epmsPlansAdapter`, `wpRestAdapter`, `htmlTableAdapter`, `htmlListAdapter` (with generic-label filtering), `gazetteAdapter`, `promiseCooldownAdapter`.
4. **Resilience, SSRF & Compliance (`scripts/lib/httpClient.ts`):**
   - Dynamic allowlist built from non-restricted HTTPS entries in `config/sources.json`.
   - SSRF guard (`isPrivateOrUnsafeIp`) and per-hop manual redirect validation.
   - `robots.txt` check & `Crawl-delay` honoring, conditional `ETag` / `If-Modified-Since` caching, and **8 MB** response ceiling.
   - **Outage Preservation:** Failing sources never delete historical records or mark them cancelled.
5. **Document Intelligence & OCR (`scripts/lib/documentIntelligence.ts`):**
   - Three-stage fallback: `pdf-parse` → `pdftotext` → `pdftoppm` + `tesseract -l eng+sin+tam`.
6. **Cross-Source Deduplication & Amendments (`scripts/lib/deduplicator.ts`):**
   - Two-pass exact URL/ref + fuzzy Jaccard (`>= 0.72`) merge preserving `sourceCitations[]`, `fieldConflicts[]`, and borderline `potentialDuplicateIds[]`.
   - Field-level diff logs deadline shifts and status changes in `amendments.json`.
7. **Partitioned Output & Integrity Gate (`scripts/validate-dataset.ts`):**
   - Splits closed historical notices into `archive-YYYY.json`, updates `search-index.json` and `sources-coverage.json`, and validates registry invariants, 9×25 matrix, zero fixtures, and zero secrets.

## CLI Commands

```bash
npm run ingest                                         # Full live sync (--slot=all)
npm run ingest:dry                                     # Dry-run without modifying public/data
npx tsx scripts/ingest.ts --slot=weekly --budget-ms=480000
npx tsx scripts/ingest.ts --source=ep-gov-lk --dry-run
npm run discover:source -- https://agency.gov.lk/tenders
npm run validate:data
```


## v1.5.0 update
See [GEOGRAPHIC_INTELLIGENCE.md](GEOGRAPHIC_INTELLIGENCE.md), [SOURCE_QUALITY.md](SOURCE_QUALITY.md), [AI_ARCHITECTURE.md](AI_ARCHITECTURE.md), [AI_EVALUATION.md](AI_EVALUATION.md), [AMENDMENT_TRACKING.md](AMENDMENT_TRACKING.md) and [PERFORMANCE_BUDGETS.md](PERFORMANCE_BUDGETS.md).
Current metrics: 222 registered sources, 39 active connectors (38 returning data), 491 primary tenders (43 open), 209 archived, 60 planned, 101 awards, 9/9 provinces, 25/25 districts, Colombo share 25%, `closingAt` 30%, dataset `schemaVersion` `1.5.0`, IndexedDB v3, 101 passing tests.


## v1.6.0 Update
- **Brand & UX:** Official Folded T identity ([BRAND_GUIDELINES.md](BRAND_GUIDELINES.md)), animated paper-fold cold splash ([SPLASH_SCREEN.md](SPLASH_SCREEN.md)), subtle 4-color Gemini glow ([INTERACTION_DESIGN.md](INTERACTION_DESIGN.md)), and Vessa-inspired fluid shell ([UI_UX_GUIDELINES.md](UI_UX_GUIDELINES.md)).
- **Procurement Intelligence & Productivity:** Multilingual EN/SI/TA deadline extraction with provenance ([DEADLINE_EXTRACTION.md](DEADLINE_EXTRACTION.md)), Extraction Review Queue (`#/review`, [DOCUMENT_REVIEW.md](DOCUMENT_REVIEW.md)), Personal Tender Inbox (`#/inbox`, [TENDER_INBOX.md](TENDER_INBOX.md)), Unified Workspace & Quote Matrix ([TENDER_WORKSPACE.md](TENDER_WORKSPACE.md)), 5-format privacy-first briefs ([SHARING_AND_BRIEFS.md](SHARING_AND_BRIEFS.md)), local explainable personalization ([PERSONALIZATION.md](PERSONALIZATION.md)), and Gemini Concise/Detailed modes with cancellation ([AI_QUALITY.md](AI_QUALITY.md)).
- **Quality & Performance:** 12 lazy-loaded route chunks keeping initial JS at ~182.3 kB gzip (`<= 196 kB` budget), 117 passing automated tests across 23 files, zero additional recurring infrastructure cost ($0).
