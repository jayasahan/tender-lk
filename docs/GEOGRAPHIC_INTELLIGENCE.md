# Geographic Intelligence — Tender LK v1.5.0

Tender LK v1.5.0 adds a zero-cost, offline-capable interactive Sri Lanka procurement map (`#/map`) covering all **9 provinces** and **25 districts**, paired with a richer multi-signal geographic classifier that eliminates the v1.4 Colombo headquarters skew.

## Key Fixes & Improvements

- **Colombo Over-Assignment Fix:** In v1.4.0, `extractProjectVsOfficeLocation()` fell back to `sourceDistrict: "Colombo"` for national agencies (`treasury-lk`, `health-gov-lk`, `waterboard-lk`, `spc-lk`, etc.) even when the notice never specified a Colombo work site, causing **221/346 (64%)** of tenders to be misassigned to Colombo. In v1.5.0, `extractRichGeography()` treats `National / All Island` sources strictly as nationwide/unknown unless the notice text explicitly specifies a project/delivery district, cutting Colombo share down to **~25%** across 491 live tenders.
- **Multi-District & Clause Separation:** `TenderRecord` now captures `districts[]`, `locationScope` (`district`, `multi-district`, `province`, `nationwide`, `unknown`), `geoConfidence` (`verified-exact`, `verified-locality`, `verified-district`, `inferred-district`, `unknown`), `geoEvidence`, `deliveryLocation`, `submissionLocation`, `siteVisitLocation`, and `officeLocation`.
- **Coverage Gap Closure:** All **9/9 provinces** and **25/25 districts** now carry live verified records (up from 22/25 in v1.4.0), including Kalutara, Mullaitivu, Badulla, Polonnaruwa, and Kegalle via newly activated sources (`rda-gov-lk`, `agrimin-gov-lk`, `mahaweli-gov-lk`, `emb-tokyo-lk`, etc.).
- **Deduplicated Counting:** District panels explicitly note when multi-district tenders are included; province and national totals deduplicate strictly by `tender.id` so multi-district opportunities are never double-counted.
- **Private Geographic Overrides:** Users can record private district/delivery overrides per tender with a mandatory evidence note, persisted strictly in local IndexedDB (`geoOverrides`) and never pushed to GitHub.
- **Non-Exact Centroid Disclosure:** District polygons and `DISTRICT_AGGREGATE_CENTERS` represent district aggregates only — never exact delivery coordinates. Zero collected tenders in a district does not imply zero procurement activity.


## v1.6.0 Update
- **Brand & UX:** Official Folded T identity ([BRAND_GUIDELINES.md](BRAND_GUIDELINES.md)), animated paper-fold cold splash ([SPLASH_SCREEN.md](SPLASH_SCREEN.md)), subtle 4-color Gemini glow ([INTERACTION_DESIGN.md](INTERACTION_DESIGN.md)), and Vessa-inspired fluid shell ([UI_UX_GUIDELINES.md](UI_UX_GUIDELINES.md)).
- **Procurement Intelligence & Productivity:** Multilingual EN/SI/TA deadline extraction with provenance ([DEADLINE_EXTRACTION.md](DEADLINE_EXTRACTION.md)), Extraction Review Queue (`#/review`, [DOCUMENT_REVIEW.md](DOCUMENT_REVIEW.md)), Personal Tender Inbox (`#/inbox`, [TENDER_INBOX.md](TENDER_INBOX.md)), Unified Workspace & Quote Matrix ([TENDER_WORKSPACE.md](TENDER_WORKSPACE.md)), 5-format privacy-first briefs ([SHARING_AND_BRIEFS.md](SHARING_AND_BRIEFS.md)), local explainable personalization ([PERSONALIZATION.md](PERSONALIZATION.md)), and Gemini Concise/Detailed modes with cancellation ([AI_QUALITY.md](AI_QUALITY.md)).
- **Quality & Performance:** 12 lazy-loaded route chunks keeping initial JS at ~182.3 kB gzip (`<= 196 kB` budget), 117 passing automated tests across 23 files, zero additional recurring infrastructure cost ($0).
