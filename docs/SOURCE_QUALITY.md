# Source Quality (v1.5.0)

`scripts/lib/sourceQuality.ts` computes `SourceQualityMetrics` per connector every run:
closing-date rate, published-date rate, district specificity (non-HQ), attachment rate, reference-number rate, active ratio, and a weighted `overallScore` (0–100).

`classifySourceStatus()` labels each run: `ok`, `legitimate-empty`, `cooldown`, `tls-error`, `http-4xx/5xx`, `rate-limited`, `parse-error`, `robots-disallowed`, `empty-result`.

Scores appear under the state badge in **Source Coverage** (`Score: N/100 · X% dates`).

## Measured (v1.5.0 run)
| Metric | v1.4.0 | v1.5.0 |
|---|---|---|
| Registered sources | 216 | 222 |
| Active connectors | 22 | 39 |
| Connectors returning data | 21 | 38 (BOI legitimately empty, PROMISe overseas cooldown) |
| Primary tenders | 346 | 491 |
| Open tenders | 7 | 43 |
| Districts covered | 22/25 | 25/25 |
| Records with `closingAt` | 24% | 30% |
| Colombo share | 64% | 25% |
| Full ingestion run | 25.5 s | 89.1 s |

`uda-gov-lk` stays `under-verification`: its CMS links 332 notices to the same 1979 Act PDF.


## v1.6.0 Update
- **Brand & UX:** Official Folded T identity ([BRAND_GUIDELINES.md](BRAND_GUIDELINES.md)), animated paper-fold cold splash ([SPLASH_SCREEN.md](SPLASH_SCREEN.md)), subtle 4-color Gemini glow ([INTERACTION_DESIGN.md](INTERACTION_DESIGN.md)), and Vessa-inspired fluid shell ([UI_UX_GUIDELINES.md](UI_UX_GUIDELINES.md)).
- **Procurement Intelligence & Productivity:** Multilingual EN/SI/TA deadline extraction with provenance ([DEADLINE_EXTRACTION.md](DEADLINE_EXTRACTION.md)), Extraction Review Queue (`#/review`, [DOCUMENT_REVIEW.md](DOCUMENT_REVIEW.md)), Personal Tender Inbox (`#/inbox`, [TENDER_INBOX.md](TENDER_INBOX.md)), Unified Workspace & Quote Matrix ([TENDER_WORKSPACE.md](TENDER_WORKSPACE.md)), 5-format privacy-first briefs ([SHARING_AND_BRIEFS.md](SHARING_AND_BRIEFS.md)), local explainable personalization ([PERSONALIZATION.md](PERSONALIZATION.md)), and Gemini Concise/Detailed modes with cancellation ([AI_QUALITY.md](AI_QUALITY.md)).
- **Quality & Performance:** 12 lazy-loaded route chunks keeping initial JS at ~182.3 kB gzip (`<= 196 kB` budget), 117 passing automated tests across 23 files, zero additional recurring infrastructure cost ($0).
