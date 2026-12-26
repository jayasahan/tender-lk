# Cross-Source Deduplication Engine

Multi-source aggregation frequently encounters the same Sri Lankan tender published on both Treasury LK and an institutional website, or across multilingual notices. [`scripts/lib/deduplicator.ts`](../scripts/lib/deduplicator.ts) deduplicates deterministically without hiding conflicting upstream facts.

## Two-Pass Strategy

1. **Pass 1 — Exact Match:**
   - Normalized URL (excluding generic multi-notice listing index URLs so distinct tenders sharing a page URL are never collapsed).
   - Normalized reference number (`>= 5` alphanumeric chars with digits) combined with entity/title token overlap.
2. **Pass 2 — High-Confidence Fuzzy Match:**
   - Title token Jaccard similarity **≥ 0.72**
   - Procuring entity similarity **≥ 0.50**
   - Compatible closing date (within 3 days) or publication date (within 10 days).

## Safe Conflict & Uncertainty Handling

- **Source authority ranking:** `promise-lk` (95) > `treasury-lk` (90) > `worldbank-lk` (85) > direct institution portal (80) > `gazette-lk` (75) > `manual-import` (40).
- **Merged provenance:** Every corroborated record keeps all `sourceCitations[]` and deduplicated `attachments[]` plus combined `languages[]`.
- **Conflict preservation:** Disagreements on `closingAt`, `bidSecurity`, or `documentFee` are stored in `fieldConflicts[]` and surfaced as warning banners on the Tender Detail page rather than silently overwritten.
- **Borderline flagging (0.52–0.71):** Potential duplicates are linked via `potentialDuplicateIds[]` for human review instead of destructively merged.
