# Tender LK — Nationwide Sri Lankan Government Procurement Intelligence Platform

**Tender LK v1.6.0** is a zero-cost, cloud-first Progressive Web App (PWA) and multi-source procurement intelligence pipeline that aggregates real Sri Lankan government tenders, planned procurements (**Procurement Radar**), and disclosed **Contract Awards** across national ministries, SOEs, universities, provincial councils, and international donor APIs — running unattended in the cloud without requiring your computer to remain powered on.

- **Live HTTPS PWA:** `https://jayasahan.github.io/tender-lk/`
- **Source Repository:** `https://github.com/jayasahan/tender-lk`
- **Recurring Additional Cost:** **$0.00 / month** (GitHub Free, GitHub Pages, free public GitHub Actions runners, IndexedDB, and optional BYOK Google AI Studio / Google AI Pro)

<p align="left"><img src="brand/svg/folded-t-wordmark.svg" alt="Tender LK — The Folded T" height="44" /></p>

## What's new in v1.6.0
- **Original Folded T Brand Identity:** Canonical geometric SVGs (`brand/svg/`) + 45 deterministic icons (`16–1024px`, `favicon.ico`, PWA maskable, Android adaptive, desktop `.ico`/`.png`, OG preview) and theme-aware `<BrandLogo />`.
- **Animated Cold-Launch Splash & Gemini Glow:** Lightweight multi-layer paper-fold splash (`0–1200ms`, skipped on deep links & repeat tab switches) and subtle 4-color pointer-reactive Gemini glow (`#4285F4/#EA4335/#FBBC05/#34A853`, zero React rerenders, opt-outable in Appearance Settings).
- **Personal Tender Inbox (`#/inbox`) & Extraction Review Queue (`#/review`):** First-launch baseline, read/unread/dismissed tracking, material amendment resurfacing, bulk actions with Undo, and private corrections for low-confidence/missing dates.
- **Multilingual Deadline Extraction (`scripts/lib/dateExtractor.ts`):** English, Sinhala, and Tamil date parsing with `DateEvidence`, `closingTimeExplicit` (no silent midnight coercion), conflict detection, and HTML entity decoding (`0` raw entities).
- **Unified Workspace, Timeline, Quotations & 5-Format Sharing Briefs:** Chronological official vs observation timeline, evidence-based document readiness checklist, comparable supplier quote matrix, Quick/Executive/Assistant/Technical/Comparison briefs with privacy previews, Spotlight natural-language `⌘K` commands, local explainable personalization, Gemini Concise/Detailed modes with `AbortController` cancellation, and 12 lazy-loaded routes keeping initial JS well under the `196 kB` gzip budget.

## What's new in v1.5.0
- **Sri Lanka Map** (`#/map`): offline 25-district map, choropleths, verified ports and airports, and a private logistics calculator.
- **39 active connectors**, 491 primary tenders (43 open), **25/25 districts**, Colombo share cut from 64% to 25%.
- **Grounded Gemini:** BM25 + verified local stats, cached Decision Briefs, private consents off by default.
- Bid profitability calculator, amendment diffs, `.ics` critical dates, 10-stage workflow, supplier quotes.

## Key Highlights (v1.4.0)

- **Nationwide Multi-Source Registry (`config/sources.json`):** **216** distinct real Sri Lankan procurement sources catalogued across **9/9 provinces and 25/25 districts**, with **22 verified HTTPS active connectors** (**9/9 provinces** and **22/25 districts** with live data), **346 primary tenders**, **188 archived tenders**, **60 planned procurements**, and **101 contract awards**.
- **Procurement Radar (`#/radar`) & Contract Awards (`#/awards`):** Track upcoming Master Procurement Plans (ePMS) and World Bank General Procurement Notices before formal bidding opens, and explore disclosed awards with honest incomplete-coverage disclosures.
- **Source Coverage Matrix (`#/coverage`):** Live 9-province × 25-district coverage explorer (highlighting Southern Province priority), lifecycle filters, OCR capability badges, and **Universal Refresh Menu** (dashboard reload, local PROMISe crawl, optional session-only PAT cloud dispatch).
- **Multilingual PDF & OCR Pipeline (`scripts/lib/documentIntelligence.ts`):** Zero-cost `pdf-parse` → `pdftotext` → `tesseract` (`eng+sin+tam`) extraction installed on `ubuntu-latest` CI runners with 8 MB caps and safe fallbacks.
- **Enhanced Apple Liquid Glass Light Default & 6 Design Systems:** Pearl-frosted Liquid Glass Light (with **Subtle / Balanced / Enhanced** Glass Intensity), flicker-free UX, live top-right `Asia/Colombo` clock, and expandable grid deadline calendar (`#/calendar`).
- **Gemini Intelligence (`#/gemini`):** Grounded SSE streaming chat + Web Handoff now covering **Active Tenders**, **Procurement Radar**, and **Contract Awards** with prompt-injection fencing and clickable record citations.
- **Unattended Cloud Sync (`Asia/Colombo`):** Free GitHub Actions scheduler runs **08:00, 12:00, 18:00 LKT daily** plus a **weekly Sunday 06:30 LKT sweep**. Optional `v1.3.1` Windows/macOS/Android/iOS local crawlers remain linked on `#/downloads` solely for direct Sri Lankan network access to `promise.lk`.

## Quick Start (Local Development)

```bash
npm install
npm run ingest              # Run live multi-source procurement ingestion
npm run discover:source -- <url>  # Safely probe a candidate source
npm run validate:data       # Validate registry, datasets, zero fixtures, zero secrets
npm run dev                 # Start Vite dev server
npm run test                # Run Vitest unit, security & UI tests
npm run build               # Build production PWA bundle
```

## Documentation Kit

| Document | Purpose |
| --- | --- |
| [SOURCE_REGISTRY.md](docs/SOURCE_REGISTRY.md) | `config/sources.json` schema, 216 entries & lifecycle breakdown |
| [NATIONAL_COVERAGE.md](docs/NATIONAL_COVERAGE.md) | Live vs registry coverage across all 9 provinces & 25 districts |
| [REGIONAL_SOURCES.md](docs/REGIONAL_SOURCES.md) | Provincial/district connectors & Southern Province focus |
| [CONNECTOR_DEVELOPMENT.md](docs/CONNECTOR_DEVELOPMENT.md) | Generic adapter catalog & `discover:source` onboarding checklist |
| [NEWSPAPER_INGESTION.md](docs/NEWSPAPER_INGESTION.md) | National newspaper compliance & manual import workflow |
| [GAZETTE_INGESTION.md](docs/GAZETTE_INGESTION.md) | `documents.gov.lk` `/auth` limit & Part I Sec IIB multilingual parser |
| [OCR_PIPELINE.md](docs/OCR_PIPELINE.md) | `pdf-parse` → `pdftotext` → Tesseract (`eng+sin+tam`) pipeline |
| [PROCUREMENT_RADAR.md](docs/PROCUREMENT_RADAR.md) | ePMS Master Plans, WB GPNs & local watchlist |
| [CONTRACT_AWARDS.md](docs/CONTRACT_AWARDS.md) | Disclosed awards dataset & incomplete-coverage banner |
| [DEDUPLICATION.md](docs/DEDUPLICATION.md) | Two-pass exact/fuzzy dedup, `fieldConflicts` & borderline flags |
| [DATA_PROVENANCE.md](docs/DATA_PROVENANCE.md) | Source citations, non-fabrication guarantees & project vs office location |
| [SOURCE_COMPLIANCE.md](docs/SOURCE_COMPLIANCE.md) | `robots.txt`, SSRF protection & restricted/demoted source table |
| [SOURCE_SCHEDULING.md](docs/SOURCE_SCHEDULING.md) | Daily + weekly LKT cron tiers, HTTP caching & runtime budgets |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Zero-cost cloud-first multi-source architecture |
| [DATA_SOURCES.md](docs/DATA_SOURCES.md) | Primary source research, PROMISe status & live portals |
| [DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) | Partitioned public JSON datasets & private IndexedDB stores |
| [INGESTION.md](docs/INGESTION.md) | Multi-source orchestrator, circuit breakers & integrity gate |
| [AUTOMATIONS.md](docs/AUTOMATIONS.md) | Unattended GitHub Actions schedules & OCR toolchain |
| [TEST_REPORT.md](docs/TEST_REPORT.md) | Automated tests, dataset verification & live visual QA |
| [BRAND_GUIDELINES.md](docs/BRAND_GUIDELINES.md) | Official Folded T logo geometry, palette & usage |
| [BRAND_ASSETS.md](docs/BRAND_ASSETS.md) | Complete brand asset manifest & regeneration script |
| [SPLASH_SCREEN.md](docs/SPLASH_SCREEN.md) | Animated paper-fold splash architecture & failsafe |
| [INTERACTION_DESIGN.md](docs/INTERACTION_DESIGN.md) | Gemini 4-color glow & microinteraction physics |
| [TENDER_INBOX.md](docs/TENDER_INBOX.md) | Personal Tender Inbox triage & amendment resurfacing |
| [TENDER_WORKSPACE.md](docs/TENDER_WORKSPACE.md) | Unified Workspace, evidence checklist & quote matrix |
| [DEADLINE_EXTRACTION.md](docs/DEADLINE_EXTRACTION.md) | Multilingual EN/SI/TA closing-date extraction & evidence |
| [DOCUMENT_REVIEW.md](docs/DOCUMENT_REVIEW.md) | Extraction Review Queue & private corrections |
| [SHARING_AND_BRIEFS.md](docs/SHARING_AND_BRIEFS.md) | 5-format printable briefs & privacy defaults |
| [PERSONALIZATION.md](docs/PERSONALIZATION.md) | Local explainable preference scoring |
| [AI_QUALITY.md](docs/AI_QUALITY.md) | Gemini Concise/Detailed modes, abort & follow-up actions |
| [PRODUCT_RESEARCH_V16.md](docs/PRODUCT_RESEARCH_V16.md) | Independent v1.6 product & technical research |
| [CHANGELOG.md](docs/CHANGELOG.md) | Release history (`v1.0.0` – `v1.6.0`) |
| [ROADMAP.md](docs/ROADMAP.md) | Next milestones & 2027 PROMISe v2 OCDS readiness |
| [DOWNLOADS_AND_DEVICES.md](docs/DOWNLOADS_AND_DEVICES.md) | Optional `v1.3.1` local crawlers for `promise.lk` |
| [WINDOWS_INSTALLER.md](docs/WINDOWS_INSTALLER.md) | `v1.3.1` Windows installer & signing disclosures |
| [WINDOWS_SIGNING_REPORT.md](docs/WINDOWS_SIGNING_REPORT.md) | Smart App Control & zero-cost Authenticode report |
| [MACOS_INSTALLER.md](docs/MACOS_INSTALLER.md) | Apple Silicon & Intel `.dmg`, LaunchAgents & Shortcut |
| [APPLE_SHORTCUT.md](docs/APPLE_SHORTCUT.md) | `Tender LK — Crawl PROMISe` iOS/iPadOS Shortcut guide |
| [ANDROID_SETUP.md](docs/ANDROID_SETUP.md) | Capacitor Android APK setup for local `promise.lk` access |
| [UI_UX_GUIDELINES.md](docs/UI_UX_GUIDELINES.md) | Canonical UI/UX, fluidity, multi-theme & motion engineering handbook |
| [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | Modular 6-theme CSS architecture, tokens & UI primitives |
| [THEMES.md](docs/THEMES.md) | All 6 design systems, Apple Liquid Glass Light default & palettes |
| [LIQUID_GLASS.md](docs/LIQUID_GLASS.md) | Enhanced Liquid Glass Light default & Glass Intensity |
| [UX_MOTION.md](docs/UX_MOTION.md) | Flicker-free fluid motion, FLIP pills & reduced-motion safeguards |
| [APPEARANCE_SETTINGS.md](docs/APPEARANCE_SETTINGS.md) | Appearance controls, Glass Intensity & `⌘K` quick theme switching |
| [ACCESSIBILITY.md](docs/ACCESSIBILITY.md) | WCAG 2.2 AA compliance, keyboard nav & mobile touch ergonomics |
| [GEMINI_INTEGRATION.md](docs/GEMINI_INTEGRATION.md) | BYOK streaming Gemini chat & Web Handoff |
| [BYOK_SECURITY.md](docs/BYOK_SECURITY.md) | API key storage, CSP & privacy terms |
| [SECURITY.md](docs/SECURITY.md) | SSRF, prompt-injection fencing & secret scanning |
| [DEPLOYMENT.md](docs/DEPLOYMENT.md) | GitHub Pages CI/CD deployment |
| [USER_GUIDE.md](docs/USER_GUIDE.md) | End-user guide across all workflows |
| [COST_AND_QUOTAS.md](docs/COST_AND_QUOTAS.md) | Zero-cost architecture & free-tier quotas |
| [TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | Diagnostics & recovery guide |
