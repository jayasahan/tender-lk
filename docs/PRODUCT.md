# Product Overview — Tender LK

## Objective

Tender LK is a personal Sri Lankan government procurement intelligence and decision-support platform designed to help business owners, bid managers, and colleagues:

1. **Discover** official Sri Lankan government procurement notices without manually polling slow portals multiple times a day.
2. **Understand** commercial requirements, official attachments, deadlines, and risks quickly via plain-English, source-cited executive summaries.
3. **Evaluate** opportunities transparently against one or more local Business Profiles (`Pursue`, `Investigate`, `Low Fit`) without fabricating win probabilities.
4. **Organize** shortlists, private notes, document checklists, and follow-up tasks privately on-device.
5. **Share** clean, public-only tender briefs with colleagues via Web Share, WhatsApp, Telegram, Email, or printable PDFs.

## Explicit Non-Goals

- Tender LK is **not** an automated bidding system. It never submits bids, accepts procurement terms, contacts procuring entities, or commits funds automatically.
- Tender LK never fabricates unavailable tender fields (values, deadlines, eligibility thresholds); unavailable fields are explicitly marked `Not specified` / `Verify in official notice`.
- Official government source notices always remain the sole authoritative reference.


## v1.6.0 Update
- **Brand & UX:** Official Folded T identity ([BRAND_GUIDELINES.md](BRAND_GUIDELINES.md)), animated paper-fold cold splash ([SPLASH_SCREEN.md](SPLASH_SCREEN.md)), subtle 4-color Gemini glow ([INTERACTION_DESIGN.md](INTERACTION_DESIGN.md)), and Vessa-inspired fluid shell ([UI_UX_GUIDELINES.md](UI_UX_GUIDELINES.md)).
- **Procurement Intelligence & Productivity:** Multilingual EN/SI/TA deadline extraction with provenance ([DEADLINE_EXTRACTION.md](DEADLINE_EXTRACTION.md)), Extraction Review Queue (`#/review`, [DOCUMENT_REVIEW.md](DOCUMENT_REVIEW.md)), Personal Tender Inbox (`#/inbox`, [TENDER_INBOX.md](TENDER_INBOX.md)), Unified Workspace & Quote Matrix ([TENDER_WORKSPACE.md](TENDER_WORKSPACE.md)), 5-format privacy-first briefs ([SHARING_AND_BRIEFS.md](SHARING_AND_BRIEFS.md)), local explainable personalization ([PERSONALIZATION.md](PERSONALIZATION.md)), and Gemini Concise/Detailed modes with cancellation ([AI_QUALITY.md](AI_QUALITY.md)).
- **Quality & Performance:** 12 lazy-loaded route chunks keeping initial JS at ~182.3 kB gzip (`<= 196 kB` budget), 117 passing automated tests across 23 files, zero additional recurring infrastructure cost ($0).
