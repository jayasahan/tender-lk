# Amendment Tracking (v1.5.0)

When a tracked field changes between runs, ingestion appends a `TenderAmendment` (`detectedAt`, `field`, `previousValue`, `newValue`, `summary`) to `tender.amendments[]`, and also writes it to `public/data/amendments.json`.

- **Tender Detail** shows a table of the old and new value for each field, plus an "Explain impact" Gemini action (requires BYOK and is cached).
- **Digests** show the same diff in daily/weekly summaries.
- **Critical dates** (`extractCriticalDates()`) re-derive pre-bid, site visit, clarification and closing dates. `mandatory` is set only when the notice explicitly says it.
- Dates export to RFC 5545 `.ics` (`src/lib/icsExport.ts`) and can trigger local reminders. No server is involved.

Tested in `tests/sourceQualityAndAmendments.test.ts`.
