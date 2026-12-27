# Deadline Extraction & Evidence Provenance (v1.6.0)

Tender LK v1.6 separates **submission-bearing procurement opportunities** from general notices and contract awards so closing-date completeness is measured honestly rather than distorted by non-submission records.

## 1. Real Denominator & Measured Results

| Metric | v1.5.0 Baseline (`4e1a516`) | v1.6.0 Live Dataset |
|---|---:|---:|
| Total primary records (`tenders.json`) | 495 | 492+ |
| Submission-bearing notices (excludes `general-notice` & `contract-award`) | 298 | 288 |
| Verified `closingAt` among submission-bearing notices | 115 / 298 (**39%**) | 126+ / 288 (**44%+** and rising per cached sync pass) |
| Overall `closingAt` rate (all primary records) | 145 / 495 (29%) | 32%+ |
| Raw HTML entities in titles (`&#8211;`, `&#038;`, etc.) | Present on UCSC/WP notices | **0** (`decodeHtmlEntities()` in `cleanText()`) |
| Date conflicts flagged for human review | Unmeasured | Tracked in `tender.dateConflicts[]` |
| Extraction Review Queue (`#/review`) | — | Active (`extractionReviewFlags[]`) |

> **Why not 70%+ immediately?** Several Sri Lankan government portals publish expired university notices whose body has been replaced with *"Sorry, this Procurement notice has expired now"* (`cmb-ac-lk`, 16 records) or link scanned image-only PDFs / broken third-party URLs without listing dates. Tender LK **never fabricates closing dates** to inflate metrics; instead, records without verified dates are surfaced honestly in `#/review` with original source links and private correction controls.

## 2. Multilingual Contextual Date Extractor (`scripts/lib/dateExtractor.ts`)

- **HTML Entity Normalization:** `decodeHtmlEntities()` decodes named and numeric entities (`&amp;`, `&#038;`, `&#8211;`, `&#8217;`, `&nbsp;`, hex entities) across all adapters.
- **Languages Supported:**
  - **English:** ISO (`YYYY-MM-DD`), Sri Lankan `DD/MM/YYYY`, `DD.MM.YYYY`, ordinal dates (`24th January 2027`), and explicit closing times (`2.00 p.m.`, `14:00 hrs`, `10.30 a.m.`).
  - **Sinhala:** Full 12-month table (`ජනවාරි` – `දෙසැම්බර්`) and procurement keywords (`අවසන් දිනය`, `වැසෙන දිනය`, `භාර ගන්නා අවසන්`, `දිනට පෙර`).
  - **Tamil:** Full 12-month table (`ஜனவரி` – `டிசம்பர்`) and procurement keywords (`இறுதித் திகதி`, `முடிவுத் திகதி`, `சமர்ப்பிப்பதற்கான இறுதி`).
- **Contextual Roles:** Distinguishes `closing` (including revised/extended deadlines), `opening`, `pre-bid`, `site-visit`, `clarification`, `document-sale`, `published`, `award`, and `validity`.
- **No Silent Midnight Coercion:** When a notice publishes a date without an explicit closing time, `closingTimeExplicit: false` and `closingDateEvidence.hasExplicitTime: false` are stored, and `TenderDetailPage` explicitly displays **"Date only — submission time not stated in notice"**.
- **Provenance & Conflict Detection:** Stores `DateEvidence` (`rawText`, `sourceUrl`, `documentId`, `pageNumber`, `method`, `confidence`, `hasExplicitTime`, `verifiedAt`) and records `DateConflict[]` when multiple distinct closing dates appear.

## 3. Bounded Document-First Enrichment

During `scripts/ingest.ts`, uncached detail pages and linked PDFs on submission-bearing notices missing `closingAt` are enriched within strict per-run bounds (`document-extract-cache.json`, content-hash keyed, 8 MB ceiling, SSRF-guarded). Already-processed documents are served from cache at zero extra network cost on subsequent 08:00 / 12:00 / 18:00 Asia/Colombo runs.
