# Tender LK — Sri Lankan Government Procurement Intelligence Platform

**Tender LK** is a zero-cost, installable Progressive Web App (PWA) and automated procurement intelligence pipeline that monitors Sri Lankan government tender opportunities, summarizes new notices with Antigravity Gemini, ranks opportunities against your local business profile, and runs unattended in the cloud without requiring your computer to remain powered on.

- **Live HTTPS PWA:** `https://jayasahan.github.io/tender-lk/`
- **Source Repository:** `https://github.com/jayasahan/tender-lk`
- **Recurring Additional Cost:** **$0.00 / month** (uses GitHub Free, GitHub Pages, IndexedDB, and your existing Google AI Pro Antigravity Cloud Automations)

## Key Highlights

- **Enhanced Apple Liquid Glass Light Default & 6 Design Systems (v1.3):** Pearl-frosted Liquid Glass Light (with configurable **Subtle / Balanced / Enhanced** Glass Intensity) is now the default across PWA, Android, Windows, and macOS — alongside Swiss Brutalism, Material 3 Expressive, Minimal / Linear, Microsoft Fluent 2, and Editorial Newspaper (`#/appearance`).
- **One-Click Cross-Platform Downloads (`#/downloads`):** Single-file Windows installer (`TenderLK-Setup.exe`), macOS Apple Silicon & Intel DMGs (`TenderLK-macOS-arm64.dmg`, `x64.dmg`), Apple Shortcut (`Tender LK — Crawl PROMISe`), and Capacitor Android APK (`TenderLK-android.apk`) — with zero manual Git/Node/PowerShell setup and published `SHA256SUMS.txt`.
- **Fluid Native-Like UX & Live Streaming Gemini:** View Transitions API navigation, spring micro-interactions, collapsible desktop sidebar, skeleton loaders, animated KPI counters, crawler progress bar, and token-by-token **SSE streaming Gemini Chat** (`#/gemini`).
- **Zero Billable Infrastructure:** No Google Cloud project, no Cloud Run, no Firebase/Firestore, no billing account, no paid signing certificates, no always-on PC.
- **Unattended 3× Daily Cloud Sync:** Persistent GitHub Actions scheduler runs at **08:00, 12:00, and 18:00 `Asia/Colombo`** (LKT), ingesting updates from Ministry of Finance Treasury & World Bank Sri Lanka and publishing updated public JSON to GitHub Pages.
- **Privacy-First Local Storage:** All bookmarks, notes, tasks, and business profiles stay strictly on your device (IndexedDB + OS DPAPI/Keychain encryption on desktop) — never uploaded to GitHub.

## Quick Start (Local Development)

```bash
npm install
npm run ingest          # Run live deterministic procurement ingestion
npm run validate:data   # Verify dataset schema, zero fixtures, zero secrets
npm run dev             # Start Vite dev server
npm run test            # Run Vitest unit, security & UI tests (52 tests)
npm run build           # Build production PWA bundle
```

## Documentation Kit

| Document | Purpose |
| --- | --- |
| [DOWNLOADS_AND_DEVICES.md](docs/DOWNLOADS_AND_DEVICES.md) | 1-click setup guide for Windows, macOS, iPhone, iPad & Android |
| [WINDOWS_INSTALLER.md](docs/WINDOWS_INSTALLER.md) | `TenderLK-Setup.exe` installation, graphical scheduling & signing disclosure |
| [MACOS_INSTALLER.md](docs/MACOS_INSTALLER.md) | Apple Silicon & Intel `.dmg`, LaunchAgents & Apple Shortcut alternative |
| [APPLE_SHORTCUT.md](docs/APPLE_SHORTCUT.md) | `Tender LK — Crawl PROMISe` direct fetch, Safari Share Sheet & Apple signing rules |
| [LIQUID_GLASS.md](docs/LIQUID_GLASS.md) | Enhanced Liquid Glass Light default, Glass Intensity & v1.2 migration |
| [UX_MOTION.md](docs/UX_MOTION.md) | View Transitions API, spring motion, skeletons & streaming Gemini |
| [RELEASE_PACKAGING.md](docs/RELEASE_PACKAGING.md) | Multi-platform GitHub Actions release matrix & reproducible builds |
| [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | Modular CSS architecture, semantic tokens & adding themes |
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
| [GEMINI_INTEGRATION.md](docs/GEMINI_INTEGRATION.md) | BYOK streaming Gemini chat, optional CI summaries & Gemini AI Pro handoff |
| [SECURITY.md](docs/SECURITY.md) | SSRF guards, prompt-injection fencing, public/private isolation & secret scanning |
| [DEPLOYMENT.md](docs/DEPLOYMENT.md) | GitHub Pages CI/CD deployment & recovery instructions |
| [USER_GUIDE.md](docs/USER_GUIDE.md) | Installing on iOS/Android/macOS/Windows, profiles, offline & sharing |
| [TEST_REPORT.md](docs/TEST_REPORT.md) | Actual automated, visual QA, Windows install & live HTTPS results |
| [COST_AND_QUOTAS.md](docs/COST_AND_QUOTAS.md) | Zero-cost breakdown & GitHub/Gemini free-tier quota management |
| [TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | Diagnostics for PROMISe reachability, Pages deploys & offline cache |
| [CHANGELOG.md](docs/CHANGELOG.md) | Release history (v1.0.0 – v1.3.0) |
| [ROADMAP.md](docs/ROADMAP.md) | Planned enhancements & 2027 PROMISe v2 OCDS readiness |
| [MOBILE_CRAWLER.md](docs/MOBILE_CRAWLER.md) | Universal crawler architecture, CORS analysis & platform compatibility matrix |
| [ANDROID_SETUP.md](docs/ANDROID_SETUP.md) | Free Tender LK Capacitor Android APK install & 1-tap PROMISe crawl guide |
| [IOS_SETUP.md](docs/IOS_SETUP.md) | Free iPhone/iPad Apple Shortcut + Safari PWA crawl setup |
| [WINDOWS_CRAWLER.md](docs/WINDOWS_CRAWLER.md) | Legacy Windows PowerShell scripts (superseded by `TenderLK-Setup.exe`) |
| [MOBILE_SYNC.md](docs/MOBILE_SYNC.md) | Cross-device public GitHub PR synchronization & fine-grained token security |
| [BYOK_SECURITY.md](docs/BYOK_SECURITY.md) | Google AI Studio BYOK key setup, free-tier models, CSP & privacy terms |
