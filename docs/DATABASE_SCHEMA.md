# Database & Storage Schema

Tender LK enforces a strict physical boundary between **public procurement datasets** (stored as version-controlled JSON in GitHub) and **private user workspace data** (stored exclusively inside the user's browser IndexedDB).

## 1. Public Datasets (`public/data/` — GitHub Pages HTTPS)

| File | Description |
| --- | --- |
| `public/data/tenders.json` | Canonical deduplicated array of primary `TenderRecord` items (`346` in v1.4.0 release snapshot) |
| `public/data/archive-YYYY.json` | Historical closed tenders partitioned by year (`archive-2020.json`–`archive-2026.json`, `188` records total) |
| `public/data/planned.json` | `PlannedDataset` — upcoming ePMS Master Plans & World Bank GPNs (`60` items) |
| `public/data/awards.json` | `AwardsDataset` — disclosed contract awards (`101` items; incomplete-coverage notice included) |
| `public/data/sources-coverage.json` | `SourceCoverageSnapshot` — 216 registry entries, runtime circuit metrics, 9×25 matrix & OCR capabilities |
| `public/data/search-index.json` | Compact `SearchIndexItem[]` projection for fast client-side filtering |
| `public/data/source-http-cache.json` | Conditional HTTP `ETag` / `Last-Modified` cache per source ID |
| `public/data/sync-status.json` | Last attempted/successful sync, next `Asia/Colombo` run, KPI totals (including planned/awards/archived), per-source health, and recent runs |
| `public/data/digests.json` | Last 21 `Asia/Colombo` Morning (`08:00`), Midday (`12:00`), and Evening (`18:00`) `DigestEntry` briefings |
| `public/data/amendments.json` | Up to 200 chronological field-level change records (deadline extensions, status transitions, newly attached addenda) |
| `public/data/ai-summaries.json` | Cache of `TenderAiInsight` objects keyed by `tender.id` with `sourceContentHash` |

### Source vs. AI Separation in `TenderRecord`
- **Verified Source & Provenance Fields:** `id`, `sourceId`, `sourceSystem`, `sourceLabel`, `sourceUrl`, `referenceNumber`, `title`, `procuringEntity`, `description`, `publishedAt`, `openingAt`, `closingAt`, `procurementMethod`, `procurementGroup`, `status` (including `'unknown'` when `closingAt` is missing), `noticeType`, `languages`, `extractionMethod`, `extractionConfidence`, `sourceCitations[]`, `fieldConflicts[]`, `potentialDuplicateIds[]`, `crossSourceMatchIds[]`, `category`, `cpvCodes`, `province`, `district`, `projectLocation`, `officeLocation`, `location`, `fundingSource`, `estimatedValue`, `bidSecurity`, `documentFee`, `eligibilityCriteria`, `contactInfo`, `submissionRequirements`, `requiredDocuments`, `attachments`, `amendments`, `firstSeenAt`, `lastSeenAt`, `lastVerifiedAt`, `contentHash`, `isFixture` (always `false`).
- **AI Enrichment Object (`tender.ai`):** Isolated sub-object (`plainEnglishSummary`, `executiveSummary`, `keyCommercialRequirements`, `potentialRisks`, `documentChecklist`, `clarificationQuestions`, `citations`, `generatedAt`, `generatedBy`, `sourceContentHash`).

## 2. Private User Storage (Browser IndexedDB: `tender-lk-private-v1`)

| Object Store | Key Path | Contents |
| --- | --- | --- |
| `userTenders` | `tenderId` | Bookmarks, workflow stage, bid/no-bid decision, assignee, private notes, checklist completion, follow-up tasks |
| `profiles` | `id` | One or more `BusinessProfile` configurations for local relevance scoring |
| `recentlyViewed` | `tenderId` | Last 20 viewed `TenderRecord` snapshots for guaranteed offline reading |
| `manualImports` | `id` | Authorized local PROMISe HTML/CSV/JSON imports |
| `crawlHistory` | `id` | Local crawler run telemetry history |
| `chatHistory` | `id` | Local Gemini BYOK chat transcript |

UI appearance settings (`tender-lk-appearance-v1`), UI preferences (`tender-lk-prefs`), and the Procurement Radar watchlist (`tender-lk-watched-plans`) are persisted in `localStorage`. None of these private stores are ever committed or transmitted to GitHub.


## v1.5.0 update
See [GEOGRAPHIC_INTELLIGENCE.md](GEOGRAPHIC_INTELLIGENCE.md), [SOURCE_QUALITY.md](SOURCE_QUALITY.md), [AI_ARCHITECTURE.md](AI_ARCHITECTURE.md), [AI_EVALUATION.md](AI_EVALUATION.md), [AMENDMENT_TRACKING.md](AMENDMENT_TRACKING.md) and [PERFORMANCE_BUDGETS.md](PERFORMANCE_BUDGETS.md).
Current metrics: 222 registered sources, 39 active connectors (38 returning data), 491 primary tenders (43 open), 209 archived, 60 planned, 101 awards, 9/9 provinces, 25/25 districts, Colombo share 25%, `closingAt` 30%, dataset `schemaVersion` `1.5.0`, IndexedDB v3, 101 passing tests.
