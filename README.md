# Tender LK — Sri Lankan Government Procurement Intelligence Platform

**Tender LK** is a zero-cost, installable Progressive Web App (PWA) and automated procurement intelligence pipeline that monitors Sri Lankan government tender opportunities, summarizes new notices with Antigravity Gemini, ranks opportunities against your local business profile, and runs unattended in the cloud without requiring your computer to remain powered on.

- **Live HTTPS PWA:** `https://jayasahan.github.io/tender-lk/`
- **Source Repository:** `https://github.com/jayasahan/tender-lk`
- **Recurring Additional Cost:** **$0.00 / month** (uses GitHub Free, GitHub Pages, IndexedDB, and your existing Google AI Pro Antigravity Cloud Automations)

## Key Highlights

- **Multi-Design-System Theme Engine (v1.2):** Choose from 6 genuinely distinct design systems (**Swiss Brutalism** default, **Apple Liquid Glass**, **Material 3 Expressive**, **Minimal / Linear**, **Microsoft Fluent 2**, and **Editorial Newspaper**) with live previews, adaptive light/dark/system modes, compact density, custom accent seeds, and WCAG 2.2 AA accessibility controls (`#/appearance`) — all with zero-FOUC pre-paint initialization.
- **Zero Billable Infrastructure:** No Google Cloud project, no Cloud Run, no Firebase/Firestore, no billing account, no always-on PC.
- **Real Official Sri Lankan Procurement Data:** Aggregates official public notices from the Ministry of Finance Sri Lanka (`treasury.gov.lk`, with automated PDF fact extraction), the World Bank Official Procurement Notices API for Sri Lanka, plus on-demand Sri Lankan network PROMISe (`promise.lk`) crawling via Android APK (`CapacitorHttp`), Apple Shortcut (iOS), Windows Local Crawler, or sanitized manual import.
- **Unattended 3× Daily Cloud Sync:** Persistent GitHub Actions scheduler runs at **08:00, 12:00, and 18:00 `Asia/Colombo`** (LKT), ingesting updates, detecting amendments, and publishing updated public JSON to GitHub Pages.
- **Privacy-First Local Storage:** All bookmarks, workflow stages, private notes, tasks, and business profiles stay strictly inside your browser's **IndexedDB** (`tender-lk-private-v1`) — never uploaded to GitHub.
- **Integrated Gemini BYOK + AI Pro Handoff:** Optional free-tier Google AI Studio API key (`#/ai-settings`) for retrieval-grounded chat (`#/gemini`) and post-crawl summaries, alongside zero-key Gemini AI Pro web handoff.

## Quick Start (Local Development)

```bash
npm install
npm run ingest          # Run live deterministic procurement ingestion
npm run validate:data   # Verify dataset schema, zero fixtures, zero secrets
npm run dev             # Start Vite dev server
npm run test            # Run Vitest unit, security & UI tests (41 tests)
npm run build           # Build production PWA bundle
```

## Documentation Kit

| Document | Purpose |
| --- | --- |
| [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | Modular v1.2 CSS architecture, semantic tokens & adding themes |
| [THEMES.md](docs/THEMES.md) | All 6 design systems, light/dark palettes & web-compatibility disclosures |
| [APPEARANCE_SETTINGS.md](docs/APPEARANCE_SETTINGS.md) | Live theme switcher, zero-FOUC loader, accent seeds & privacy isolation |
| [CRAWLER_DIAGNOSTICS.md](docs/CRAWLER_DIAGNOSTICS.md) | 13-state crawler telemetry, compatibility cache & platform recovery matrix |
| [ACCESSIBILITY.md](docs/ACCESSIBILITY.md) | WCAG 2.2 AA contrast, `/` keyboard search, reduced motion/transparency |
| [PRODUCT.md](docs/PRODUCT.md) | Product vision, workflows, and user personas |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Zero-cost system architecture & data flow diagrams |
| [FEATURES.md](docs/FEATURES.md) | Complete feature matrix & UI capabilities |
| [DATA_SOURCES.md](docs/DATA_SOURCES.md) | Phase 1 PROMISe research, live sources, access constraints & fallback import |
| [DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) | Public JSON dataset schemas & private IndexedDB stores |
| [INGESTION.md](docs/INGESTION.md) | Deterministic ingestion, PDF extraction, deduplication & amendment tracking |
| [AUTOMATIONS.md](docs/AUTOMATIONS.md) | Scheduled cloud ingestion (`08:00`, `12:00`, `18:00 Asia/Colombo`) & verification |
| [GEMINI_INTEGRATION.md](docs/GEMINI_INTEGRATION.md) | BYOK Gemini chat, optional CI summaries & Gemini AI Pro handoff |
| [SECURITY.md](docs/SECURITY.md) | SSRF guards, prompt-injection fencing, public/private isolation & secret scanning |
| [DEPLOYMENT.md](docs/DEPLOYMENT.md) | GitHub Pages CI/CD deployment & recovery instructions |
| [USER_GUIDE.md](docs/USER_GUIDE.md) | Installing on iOS/Android/macOS/Windows, profiles, offline & sharing |
| [TEST_REPORT.md](docs/TEST_REPORT.md) | Actual automated, 6-theme visual QA & live HTTPS results |
| [COST_AND_QUOTAS.md](docs/COST_AND_QUOTAS.md) | Zero-cost breakdown & GitHub/Gemini free-tier quota management |
| [TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | Diagnostics for PROMISe reachability, Pages deploys & offline cache |
| [CHANGELOG.md](docs/CHANGELOG.md) | Release history (v1.0.0, v1.1.0 & v1.2.0) |
| [ROADMAP.md](docs/ROADMAP.md) | Planned enhancements & 2027 PROMISe v2 OCDS readiness |
| [MOBILE_CRAWLER.md](docs/MOBILE_CRAWLER.md) | Universal crawler architecture, CORS analysis & platform compatibility matrix |
| [ANDROID_SETUP.md](docs/ANDROID_SETUP.md) | Free Tender LK Capacitor Android APK install & 1-tap PROMISe crawl guide |
| [IOS_SETUP.md](docs/IOS_SETUP.md) | Free iPhone/iPad Apple Shortcut + Safari PWA crawl setup |
| [WINDOWS_CRAWLER.md](docs/WINDOWS_CRAWLER.md) | Optional Windows PowerShell local crawler & Task Scheduler setup |
| [MOBILE_SYNC.md](docs/MOBILE_SYNC.md) | Cross-device public GitHub PR synchronization & fine-grained token security |
| [BYOK_SECURITY.md](docs/BYOK_SECURITY.md) | Google AI Studio BYOK key setup, free-tier models, CSP & privacy terms |
