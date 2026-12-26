# Data Provenance & Integrity Rules

Every procurement record in Tender LK separates **verified official source facts** from **derived metadata** and **AI-generated summaries**.

## Key Provenance Fields

- `sourceSystem` / `sourceLabel` / `sourceUrl`: Exact originating portal and notice URL.
- `sourceCitations[]`: Array of corroborating portals, URLs, detected language, and `seenAt` timestamp.
- `extractionMethod`: `json-api`, `html-structured`, `pdf-text`, `ocr-tesseract`, or `manual-import`.
- `extractionConfidence`: `high` (explicit closing date extracted), `medium` (publication date present), or `low` (sparse notice metadata).
- `fieldConflicts[]`: Surfaces disagreements when multiple sources report different closing dates, bid securities, or fees.
- `projectLocation` vs `officeLocation`: Distinguishes where works/delivery occur from the procuring entity's headquarters.
- `firstSeenAt`, `lastSeenAt`, `lastVerifiedAt`, and `contentHash`: Immutable audit trail for change detection and amendments.

## Non-Fabrication Guarantees

- Missing `closingAt` produces `status: "unknown"` — never defaulted to `"active"`.
- Unavailable contract values, bid securities, and document fees remain `null`.
- Zero fixture or mock records are permitted in `public/data/` (enforced by `scripts/validate-dataset.ts`).
- AI interpretations (`ai` field) are strictly separated from official fields and cite exact source IDs.
