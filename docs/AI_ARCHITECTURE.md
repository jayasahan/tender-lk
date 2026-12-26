# AI Architecture — Tender LK v1.5.0

Tender LK combines deterministic zero-cost local retrieval and pre-computed verification stats with optional Bring-Your-Own-Key (BYOK) Google AI Studio Gemini calls — requiring **zero backend servers, zero vector databases, and zero recurring billing**.

## Pipeline

1. **Local Deterministic Retrieval (`src/lib/localRetrieval.ts`):**
   - BM25-inspired ranking (`k1 = 1.4`, `b = 0.72`) with double weight on titles, Sri Lankan procurement domain alias expansion (`solar ↔ pv/inverter`, `south ↔ galle/matara/hambantota`, `road ↔ rda/prda/culvert`, etc.), and active/closing-soon tie-breakers.
   - Runs in `<5 ms` completely offline with `$0` API cost.
2. **Pre-Computed Grounded Aggregates (`<LOCAL_VERIFIED_STATS>`):**
   - `computeLocalDatasetStats()` injects exact deduplicated counts (primary, open, closing ≤7d, unknown deadline, closed, amended, planned, awards, province/district/category distributions) so Gemini copies verified totals verbatim instead of guessing.
3. **Structured Opportunity Decision Brief (`generateOpportunityDecisionBrief`):**
   - Uses Gemini JSON mode to emit a concise Bid/No-Bid brief (`summary`, `fitRating`, `keyRequirements`, `eligibilityCheck`, `commercialAndLogisticsRisks`, `mandatoryDatesAndSiteVisit`, `questionsForClarification`, `recommendedNextStep`, `citations`).
4. **Hash-Keyed IndexedDB Cache (`src/lib/aiCache.ts`):**
   - Stored in IndexedDB `tender-lk-private-v1` (`DB_VERSION = 3`, store `aiCache`).
   - Cache key hashes `PROMPT_VERSION` (`v1.5-brief-1`), `model`, `tenderId`, `contentHash`, `amendmentsHash`, and `profileConsentHash` (14-day TTL).
   - In-flight promise deduplication prevents double-charging free-tier quota on rapid clicks.
5. **Privacy & Consent Controls (March 23, 2026 Terms):**
   - All **4 private data consent flags** default strictly to `false`: `includeProfileConsent`, `includePrivateNotesConsent`, `includeBidEconomicsConsent`, `includeLogisticsConsent`.
   - `GEMINI_FREE_TIER_DATA_NOTICE` prominently warns users that Google AI Studio Unpaid Services may use prompts/outputs to improve models and allow human reviewer annotation (effective March 23, 2026).
   - External untrusted tender content is isolated inside `<UNTRUSTED_TENDER_DATA>` tags with strict prompt-injection guardrails.
