# Cost & Quota Breakdown

## Recurring Monthly Infrastructure Cost: **$0.00 / month**

| Component | Service / Tier | Monthly Cost | Limits & Quota Notes |
| --- | --- | --- | --- |
| Source Code & JSON Dataset Storage | GitHub Free (Public Repo) | **$0.00** | Unlimited public repository bandwidth within fair use; dataset JSON is ~400 KB |
| HTTPS PWA Static Hosting & CDN | GitHub Pages (Free) | **$0.00** | Soft limit: 1 GB published site, 100 GB bandwidth/month, 10 builds/hour (Tender LK uses 3 builds/day) |
| CI/CD Deployments | GitHub Actions (Public Repo) | **$0.00** | Unlimited free minutes on public repositories (~45s × 3/day = ~2.5 min/day) |
| Private User Storage | Browser IndexedDB & `localStorage` | **$0.00** | Stored locally on user device; zero cloud database charges |
| Scheduled Ingestion & AI Summaries | Antigravity Cloud Automations (Google AI Pro) | **$0.00 extra** | Included in user's existing Google AI Pro subscription; deterministic scripts minimize AI token usage |
| Interactive Deep Analysis | Gemini AI Pro Web Handoff | **$0.00 extra** | Uses user's existing Google AI Pro account directly; zero developer API billing |
| Google Cloud / Cloud Run / Firestore | **Not used** | **$0.00** | Explicitly excluded per zero-billing requirement |

## Quota Conservation Measures

1. **Deterministic Ingestion First:** All HTTP fetching, pagination, HTML/JSON parsing, PDF text extraction, deduplication, and amendment diffing execute in plain TypeScript (`scripts/ingest.ts`) with zero LLM tokens.
2. **Delta-Only AI Summarization:** `contentHash` caching (`public/data/ai-summaries.json`) guarantees Antigravity agents only summarize newly discovered or modified tenders — on quiet cycles with 0 changes, zero AI summary tokens are spent.
3. **Bounded PDF Parsing:** Capped at 18 uncached PDFs per sync (max 5 MB, 4 pages each) and cached by attachment URL thereafter.


## v1.6.0 Update
- **Brand & UX:** Official Folded T identity ([BRAND_GUIDELINES.md](BRAND_GUIDELINES.md)), animated paper-fold cold splash ([SPLASH_SCREEN.md](SPLASH_SCREEN.md)), subtle 4-color Gemini glow ([INTERACTION_DESIGN.md](INTERACTION_DESIGN.md)), and Vessa-inspired fluid shell ([UI_UX_GUIDELINES.md](UI_UX_GUIDELINES.md)).
- **Procurement Intelligence & Productivity:** Multilingual EN/SI/TA deadline extraction with provenance ([DEADLINE_EXTRACTION.md](DEADLINE_EXTRACTION.md)), Extraction Review Queue (`#/review`, [DOCUMENT_REVIEW.md](DOCUMENT_REVIEW.md)), Personal Tender Inbox (`#/inbox`, [TENDER_INBOX.md](TENDER_INBOX.md)), Unified Workspace & Quote Matrix ([TENDER_WORKSPACE.md](TENDER_WORKSPACE.md)), 5-format privacy-first briefs ([SHARING_AND_BRIEFS.md](SHARING_AND_BRIEFS.md)), local explainable personalization ([PERSONALIZATION.md](PERSONALIZATION.md)), and Gemini Concise/Detailed modes with cancellation ([AI_QUALITY.md](AI_QUALITY.md)).
- **Quality & Performance:** 12 lazy-loaded route chunks keeping initial JS at ~182.3 kB gzip (`<= 196 kB` budget), 117 passing automated tests across 23 files, zero additional recurring infrastructure cost ($0).
