# Features — Tender LK

## Procurement Intelligence Dashboard
- Live KPI strip: Active Opportunities, Newly Indexed (48h), Closing Within 7 Days, Business Profile Relevant Fit, Shortlisted, and Amended tenders.
- Latest Morning / Midday / Evening `Asia/Colombo` digest highlight card.
- Source Health & Data Freshness banner with last attempted/successful timestamps and next scheduled run.
- Category distribution chart and Offline-Cached Recently Viewed list.

## Search, Filtering & Sorting
- Fast keyword & multi-token natural-language search across titles, procuring entities, reference numbers, descriptions, districts, funding sources, and AI summaries.
- Faceted filters: Status (`Active`, `Closing Soon`, `Awarded`, `Closed`), Industry Category, Official Source, Sri Lankan District, Funding Source, Saved Only, and Business Profile Fit Only.
- Sorting by Newest Published, Soonest Deadline, Best Profile Fit, and Procuring Entity A–Z.
- Instant toggle between **Cards** and **Data Table** layouts (persisted locally).

## Tender Detail & Public Share Pages
- Stable shareable routes (`#/tender/<id>` for full workspace; `#/share/<id>` for clean public-only sharing).
- Explicit visual separation between **AI Interpretation & Executive Summary** and **Verified Official Source Record**.
- Direct links to official notices and downloadable PDFs with expandable extracted PDF text previews.
- Private IndexedDB Bid Workspace: Bookmark, Workflow Stage (`Watching` → `Submitted` / `No-Bid`), Bid/No-Bid Decision, Assigned Colleague, Private Notes, Interactive Document Preparation Checklist, and Follow-up Tasks.

## Decision Support & Comparison
- Multiple local **Business Profiles** (industries, products/services, districts, LKR contract range, experience, certifications, excluded categories).
- Explainable 7-dimension Fit Evaluation (`Pursue`, `Investigate`, `Low Fit`) clearly labeled as a matching index (not a win probability).
- Side-by-side comparison matrix for up to 4 tenders plus one-click multi-tender **Compare in Gemini AI Pro**.

## Calendar, Digests, Sharing & PWA
- Chronological Submission Deadline Calendar in `Asia/Colombo` (LKT) with single-click `.ics` calendar download.
- Morning (08:00), Midday (12:00), and Evening (18:00) LKT Digests + field-level Amendments Tracker.
- Native Web Share API, WhatsApp, Telegram, Email, Copy Summary, Copy Public Link, Copy Official Link, and Printable Tender Brief (`@media print`).
- Genuine installable PWA with Web App Manifest, maskable icons, offline Service Worker, light/dark modes, and private JSON workspace backup export/import.


## v1.6.0 Update
- **Brand & UX:** Official Folded T identity ([BRAND_GUIDELINES.md](BRAND_GUIDELINES.md)), animated paper-fold cold splash ([SPLASH_SCREEN.md](SPLASH_SCREEN.md)), subtle 4-color Gemini glow ([INTERACTION_DESIGN.md](INTERACTION_DESIGN.md)), and Vessa-inspired fluid shell ([UI_UX_GUIDELINES.md](UI_UX_GUIDELINES.md)).
- **Procurement Intelligence & Productivity:** Multilingual EN/SI/TA deadline extraction with provenance ([DEADLINE_EXTRACTION.md](DEADLINE_EXTRACTION.md)), Extraction Review Queue (`#/review`, [DOCUMENT_REVIEW.md](DOCUMENT_REVIEW.md)), Personal Tender Inbox (`#/inbox`, [TENDER_INBOX.md](TENDER_INBOX.md)), Unified Workspace & Quote Matrix ([TENDER_WORKSPACE.md](TENDER_WORKSPACE.md)), 5-format privacy-first briefs ([SHARING_AND_BRIEFS.md](SHARING_AND_BRIEFS.md)), local explainable personalization ([PERSONALIZATION.md](PERSONALIZATION.md)), and Gemini Concise/Detailed modes with cancellation ([AI_QUALITY.md](AI_QUALITY.md)).
- **Quality & Performance:** 12 lazy-loaded route chunks keeping initial JS at ~182.3 kB gzip (`<= 196 kB` budget), 117 passing automated tests across 23 files, zero additional recurring infrastructure cost ($0).
