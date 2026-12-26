# Changelog

## v1.2.0 — 2026-12-26
- **Modular Multi-Design-System Architecture (`src/styles/`, `src/lib/themeEngine.ts`, `public/theme-init.js`):** Replaced the monolithic stylesheet with semantic tokens + six genuinely distinct design systems in a single `8.1 kB` gzip CSS bundle, applied synchronously before first paint (zero FOUC, CSP-compliant `script-src 'self'`).
- **Six Selectable Themes (Light & Dark Modes):**
  1. **Swiss Brutalism (Default):** Modular archival paper `#F4F3EE` / `#0E0E0D`, `1.5px` structural rules, sharp `0px` corners, `#D62323` Swiss red accents, numbered editorial sections, tabular KPIs.
  2. **Apple Liquid Glass (Web-Compatible):** Translucent floating chrome (`backdrop-filter`) over crisp tender cards with reduced-transparency fallback.
  3. **Material 3 Expressive:** Layered tonal containers, full-pill controls, dynamic tonal accent seeds.
  4. **Minimal / Linear:** High-density neutral desktop workspace with subtle `1px` borders and `/` keyboard search.
  5. **Microsoft Fluent 2:** Mica-inspired neutral layers, left active nav indicator bar, reduced-transparency fallback.
  6. **Editorial / Financial Newspaper:** `Newsreader` / `Georgia` serif broadsheet headlines, double masthead rules, burgundy & navy accents.
- **Dedicated Appearance & Themes Page (`#/appearance`):** Live visual preview cards for all 6 themes, System/Light/Dark mode, Comfortable/Compact density, Small/Default/Large font size, 7 accent presets, Reduced Motion, Reduced Transparency, High Contrast, and 1-click Reset.
- **Overhauled PROMISe Crawler UX & 13-State Diagnostics (`src/lib/mobileCrawler.ts`, `src/pages/CrawlPromisePage.tsx`):** Eliminated the misleading immediate `"ERROR / direct-pwa-cors"` zero-KPI wall; added cached browser compatibility checks, honest ambiguity disclosure for browser `Failed to fetch`, strict Android native `CapacitorHttp` priority, 13 compact telemetry states, conditional stat strip (hidden when 0 pages fetched), expandable diagnostics drawer, and platform-specific primary actions.
- **Unified Settings Hub & Accessibility:** Redesigned `#/settings` into an 8-section configuration hub (Appearance, AI & API Key, Crawler, GitHub Sync, Business Profiles, Notifications, Privacy & Local Data, About & Diagnostics), added skip-to-content link, `/` global search shortcut, and `v1.2.0` service worker cache (`public/sw.js`).
- **Expanded QA & Docs:** Added 15 new automated tests (41/41 passing), performed 20-view Playwright visual QA across all 6 themes (light & dark) + mobile/tablet/desktop with zero overflow or console errors, and added `DESIGN_SYSTEM.md`, `THEMES.md`, `APPEARANCE_SETTINGS.md`, `CRAWLER_DIAGNOSTICS.md`, and `ACCESSIBILITY.md`.

## v1.1.0 — 2026-12-26
- **Universal Shared Crawler Core (`src/lib/crawlerCore.ts`):** Unified TypeScript parser, HTML sanitizer (strips scripts/iframes/event handlers/`javascript:` URIs), Sri Lanka `Asia/Colombo` date parser, pagination discovery, CAPTCHA/login-wall detector, and cross-source duplicate linker shared across Cloud Actions, Mobile, and Windows.
- **Crawl PROMISe Now (`#/crawl`):** Platform auto-detecting command center with live telemetry, Start/Cancel/Retry, direct CORS probe (Method A), Capacitor Android native HTTP crawler (Method B), iPhone/iPad Apple Shortcut launcher & clipboard importer (Method C), and clearly labeled sanitized Manual Fallback (Method D).
- **Capacitor Android Native App (`android/`, `.github/workflows/build-android-apk.yml`):** Unified Android APK wrapping Tender LK with `CapacitorHttp`, `usesCleartextTraffic="false"`, `allowBackup="false"`, minimal `INTERNET` + `ACCESS_NETWORK_STATE` permissions, `tenderlk://` deep links, and automated GitHub Releases APK publishing ($0 Play Store fee).
- **Optional Windows Local Crawler (`scripts/local-crawl.ts`, `scripts/windows/*.ps1`):** Ready-to-install PowerShell installer, Run Now script, and 08:00/12:00/18:00 LKT + startup catch-up Task Scheduler scripts.
- **Cross-Device Public GitHub Sync (`src/lib/githubSync.ts`):** Session-only repository-scoped Fine-Grained PAT publishing validated public records via reviewable Pull Requests with conflict-safe cloud merging.
- **Google AI Studio BYOK & Built-in Gemini Chat (`#/ai-settings`, `#/gemini`):** Official `generativelanguage.googleapis.com/v1beta` client sending keys strictly via `x-goog-api-key` header (session-only default), live model discovery, free-tier model recommendations (`gemini-helium`, `gemini-3.5-flash-lite`, `gemini-3.8-flash`), local daily request budget & usage counters, retrieval-grounded chat with clickable citations, prompt-injection fencing, optional post-crawl AI enrichment (including Sinhala/Tamil translation), and optional GitHub Actions `GEMINI_API_KEY` secret support.
- **Upgraded Source Health Dashboard & Strict CSP:** Separate monitoring across all 5 source channels (PROMISe Cloud, PROMISe Mobile, PROMISe Windows, Ministry of Finance Treasury, World Bank Sri Lanka), `Local Only` vs `Synced` record indicators, and strict `Content-Security-Policy` meta tag in `index.html`.
- **Extended QA & Documentation:** Added 11 new automated tests (26 total tests passing), compiled & verified Android APK, and added `MOBILE_CRAWLER.md`, `ANDROID_SETUP.md`, `IOS_SETUP.md`, `WINDOWS_CRAWLER.md`, `MOBILE_SYNC.md`, and `BYOK_SECURITY.md`.

## v1.0.0 — 2026-12-26
- Initial production release of **Tender LK** on zero-cost GitHub Free + GitHub Pages + IndexedDB + GitHub Actions 3× daily `Asia/Colombo` scheduler with 222 real Sri Lankan government procurement notices.
