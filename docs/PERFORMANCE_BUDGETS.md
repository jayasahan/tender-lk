# Performance Budgets (v1.5.0)

Measured from `npm run build` (Vite 6) on the v1.5.0 commit.

| Asset | v1.4.0 gzip | v1.5.0 gzip | Budget |
|---|---|---|---|
| Initial JS (`index-*.js`) | 161.08 kB | 175.49 kB (+14.41) | ≤ 196 kB |
| Lazy map chunk (`GeographicMapPage-*.js`) | — | 9.99 kB | ≤ 25 kB |
| CSS | 12.12 kB | 12.14 kB | ≤ 16 kB |
| `sri-lanka-map.json` | — | 10.5 kB (30.4 kB raw) | ≤ 40 kB |
| `sri-lanka-infrastructure.json` | — | 3.3 kB (20.1 kB raw) | ≤ 10 kB |

The map page and its data load only on `#/map`. The service worker (`tender-lk-v1.5.0`) precaches both JSON files so the map works offline. No map tiles or paid APIs are used.


## v1.6.0 Update
- **Brand & UX:** Official Folded T identity ([BRAND_GUIDELINES.md](BRAND_GUIDELINES.md)), animated paper-fold cold splash ([SPLASH_SCREEN.md](SPLASH_SCREEN.md)), subtle 4-color Gemini glow ([INTERACTION_DESIGN.md](INTERACTION_DESIGN.md)), and Vessa-inspired fluid shell ([UI_UX_GUIDELINES.md](UI_UX_GUIDELINES.md)).
- **Procurement Intelligence & Productivity:** Multilingual EN/SI/TA deadline extraction with provenance ([DEADLINE_EXTRACTION.md](DEADLINE_EXTRACTION.md)), Extraction Review Queue (`#/review`, [DOCUMENT_REVIEW.md](DOCUMENT_REVIEW.md)), Personal Tender Inbox (`#/inbox`, [TENDER_INBOX.md](TENDER_INBOX.md)), Unified Workspace & Quote Matrix ([TENDER_WORKSPACE.md](TENDER_WORKSPACE.md)), 5-format privacy-first briefs ([SHARING_AND_BRIEFS.md](SHARING_AND_BRIEFS.md)), local explainable personalization ([PERSONALIZATION.md](PERSONALIZATION.md)), and Gemini Concise/Detailed modes with cancellation ([AI_QUALITY.md](AI_QUALITY.md)).
- **Quality & Performance:** 12 lazy-loaded route chunks keeping initial JS at ~182.3 kB gzip (`<= 196 kB` budget), 117 passing automated tests across 23 files, zero additional recurring infrastructure cost ($0).
