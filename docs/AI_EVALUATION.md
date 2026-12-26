# AI Evaluation (v1.5.0)

Tender LK grounds Gemini (BYOK, Google AI Studio) on local data only.

## Grounding pipeline
1. **BM25 retrieval** (`src/lib/localRetrieval.ts`) with domain alias expansion and an optional district filter. Top 8 tenders (+3 plans/awards in `all` scope). Runs offline in under 5 ms.
2. **`<LOCAL_VERIFIED_STATS>`**: deterministic counts (status, province, district, category, closing-date coverage). The system prompt forbids estimating totals.
3. **`<UNTRUSTED_TENDER_DATA>`** wrapper: prompt-injection isolation; record IDs must be cited.
4. Optional private blocks (`<USER_BUSINESS_PROFILE>`, notes, `<USER_LOGISTICS_PROFILE>`) are sent **only** when the matching consent toggle is on. All toggles default to `false`.

## Deterministic tests (`tests/aiEvaluation.test.ts`)
- Expands Sri Lankan domain aliases and ranks exact BM25 matches first.
- Emits an exact, deterministic `<LOCAL_VERIFIED_STATS>` block.
- All 4 private consent flags default to `false`; the March 23, 2026 Free Tier notice is present.
- The AI cache key changes when the content hash, amendments or consent hash change.

## Caching
IndexedDB `aiCache` uses hash-keyed entries with a 14-day TTL and in-flight dedup. A repeated Decision Brief makes 0 API calls.
