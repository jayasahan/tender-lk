# Database & Storage Schema

Tender LK enforces a strict physical boundary between **public procurement datasets** (stored as version-controlled JSON in GitHub) and **private user workspace data** (stored exclusively inside the user's browser IndexedDB).

## 1. Public Datasets (`public/data/` — GitHub Pages HTTPS)

| File | Description |
| --- | --- |
| `public/data/tenders.json` | Canonical deduplicated array of `TenderRecord` items (`schemaVersion`, `generatedAt`, `count`, `tenders[]`) |
| `public/data/sync-status.json` | Last attempted/successful sync, next `Asia/Colombo` run, KPI totals, category counts, per-source `SourceHealth[]`, and last 30 `SyncRunEntry` logs |
| `public/data/digests.json` | Last 21 `Asia/Colombo` Morning (`08:00`), Midday (`12:00`), and Evening (`18:00`) `DigestEntry` briefings |
| `public/data/amendments.json` | Up to 200 chronological field-level change records (deadline extensions, status transitions, newly attached addenda) |
| `public/data/ai-summaries.json` | Cache of `TenderAiInsight` objects keyed by `tender.id` with `sourceContentHash` to prevent redundant AI regeneration |

### Source vs. AI Separation in `TenderRecord`
- **Verified Source Fields:** `id`, `sourceId`, `sourceSystem`, `sourceLabel`, `sourceUrl`, `referenceNumber`, `title`, `procuringEntity`, `description`, `publishedAt`, `openingAt`, `closingAt`, `procurementMethod`, `procurementGroup`, `status`, `category`, `cpvCodes`, `location`, `district`, `fundingSource`, `estimatedValue`, `bidSecurity`, `documentFee`, `eligibilityCriteria`, `contactInfo`, `submissionRequirements`, `requiredDocuments`, `attachments`, `amendments`, `firstSeenAt`, `lastSeenAt`, `lastVerifiedAt`, `contentHash`, `isFixture` (always `false` in production).
- **AI Enrichment Object (`tender.ai`):** Isolated sub-object (`plainEnglishSummary`, `executiveSummary`, `keyCommercialRequirements`, `potentialRisks`, `documentChecklist`, `clarificationQuestions`, `citations`, `generatedAt`, `generatedBy`, `sourceContentHash`).

## 2. Private User Storage (Browser IndexedDB: `tender-lk-private-v1`)

| Object Store | Key Path | Contents |
| --- | --- | --- |
| `userTenders` | `tenderId` | Bookmarks, workflow stage, bid/no-bid decision, assignee, private notes, checklist completion, follow-up tasks |
| `profiles` | `id` | One or more `BusinessProfile` configurations for local relevance scoring |
| `recentlyViewed` | `tenderId` | Last 20 viewed `TenderRecord` snapshots for guaranteed offline reading |
| `manualImports` | `id` | Authorized local PROMISe HTML/CSV/JSON imports |

UI theme and layout preferences are persisted in `localStorage` under `tender-lk-prefs`. None of these private stores are ever committed or transmitted to GitHub.
