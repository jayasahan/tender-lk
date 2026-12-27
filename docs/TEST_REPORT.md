# Test & Verification Report — Tender LK v1.4.0

**Verification Date:** 26 December 2026  
**Environment:** Remote Linux Sandbox (Node.js 22, Vitest 2.1.9, ESLint 9, TypeScript 5.7, Vite 6.4.6, Poppler `pdftotext` 24.02.0, Tesseract 5.3.4 `eng`/`sin`/`tam`) + GitHub Actions Free Public Matrix (`ubuntu-latest`)

## 1. Static Analysis, Dataset & Build Verification

| Check | Command / Mechanism | Outcome |
| --- | --- | --- |
| Strict TypeScript Type Check | `npm run typecheck` (`tsc -b --noEmit`) | **PASS** (0 errors) |
| ESLint Static Linting | `npm run lint` (`eslint src scripts tests`) | **PASS** (0 errors, 0 warnings) |
| Live Multi-Source Ingestion | `npx tsx scripts/ingest.ts --slot=all --trigger=manual` | **PASS** (`17.15s`; `21` of `22` active connectors `ok`, `boi-lk` degraded on generic-label filter, `promise-lk` skipped in cooldown) |
| Dataset, Registry & Secret Guard | `npm run validate:data` | **PASS** (`216` registry sources, `346` live tenders, `188` archived, `60` planned, `101` awards, `9/9` provinces, `22/25` districts with live data, `0` fixtures, `0` secrets) |
| Production PWA Bundle Build | `npm run build` | **PASS** (`index.html` `0.98 kB` gzip; CSS `66.26 kB` / `12.12 kB` gzip; JS `569.81 kB` / `161.08 kB` gzip; built in `4.50s`) |

## 2. Automated Unit, Security & UI Component Tests (`npm test`)

**Total:** **82 / 82 tests passed** across **16 test files**:
- `tests/sourceRegistry.test.ts` (**3/3 PASS**): ≥100 real sources, all 9 provinces & 25 districts, strict `enabled === active` + HTTPS invariant, honest classifications for `slpa-lk`, `ungm-lk`, `boc-lk`, `promise-lk`, `gazette-lk`, `airport-lk`, `nw-gov-lk`, `ceb-lk`, `doa-gov-lk`, `uda-gov-lk`, and 10 national newspapers.
- `tests/adaptersAndStatus.test.ts` (**8/8 PASS**): `computeTenderStatus` (`unknown` when recent `closingAt` missing, `closed` when >1 yr old), `detectNoticeType`, `detectLanguages`, Sri Lankan geography inference, `parseStructuredTableHtml` (PRDA-SP & Eastern PC POST table), `parseHtmlListPage` generic-label & non-procurement filtering, Gazette Part I Sec IIB multilingual parser, SSRF IP blocker (`isPrivateOrUnsafeIp`), and `circuitBreaker.ts` transitions with 24h `promise-lk` cooldown.
- `tests/deduplicator.test.ts` (**3/3 PASS**): Exact reference merge + citation preservation, fuzzy Jaccard ≥0.72 merge + `fieldConflicts` on deadline disagreement, and borderline 0.52–0.71 `potentialDuplicateIds` flagging without destructive merge.
- `tests/documentIntelligence.test.ts` (**3/3 PASS**): OCR capability detection, PDF/PNG/JPEG magic bytes, and graceful empty/corrupted/HTML buffer handling.
- `tests/v14Pages.test.tsx` (**5/5 PASS**): `ProcurementRadarPage`, `ContractAwardsPage` (incomplete-coverage disclosure), `SourceCoveragePage` (216 registry total & 9×25 matrix), `UniversalRefreshMenu`, and `DashboardPage` clickable 9-province Geographic Explorer.
- Preserved v1.0–v1.3.1 suites: `tests/v13.test.ts` (9), `tests/v13-ui.test.tsx` (2), `tests/v131-windows-hotfix.test.ts` (4), `tests/calendar-ux.test.tsx` (4), `tests/v12.test.ts` (12), `tests/v12-ui.test.tsx` (3), `tests/v11.test.ts` (8), `tests/v11-ui.test.tsx` (3), `tests/ingestion.test.ts` (7), `tests/intelligence.test.ts` (5), `tests/ui.test.tsx` (3).

## 3. Visual QA (Enhanced Liquid Glass — Mobile, Tablet & Desktop)

Captured and visually inspected Playwright Chromium screenshots across **8 v1.3 views** (Desktop `1280×800` Light & Dark, `#/downloads`, `#/appearance`, `#/crawl`, Mobile `390×844` Dashboard & Downloads, Tablet `820×1180` Dashboard):
- Confirmed fresh default renders `data-design-system="apple-liquid-glass"`, `data-theme="light"`, `data-glass-intensity="enhanced"`.
- **Two visual bugs discovered during inspection and fixed immediately prior to release:**
  1. `.desktop-only` sidebar collapse button specificity on mobile (`<= 860px`) fixed with `!important` so mobile search bar has full comfortable width.
  2. Dark-mode Liquid Glass `.btn-primary` specificity fixed so primary CTAs retain crisp blue contrast in Dark Mode.
- **0 horizontal overflow**, **0 uncaught page errors** across all tested viewports.

## 4. Multi-Platform Release & Clean-VM Installer Verification

| Platform | CI Runner | Verification |
| --- | --- | --- |
| **Windows (`TenderLK-Setup.exe`)** | `windows-latest` | Automated silent install (`/S`), executable verification, silent upgrade preserving `%APPDATA%\Tender LK`, silent uninstall verification |
| **macOS (`TenderLK-macOS-arm64.dmg` & `x64.dmg`)** | `macos-latest` | Built both Apple Silicon & Intel DMGs via `electron-builder` |
| **Apple Shortcut (`Tender LK — Crawl PROMISe`)** | `macos-latest` | Generated plist + attempted `shortcuts sign --mode anyone` (actual outcome reported cleanly on GitHub Release `v1.3.0`) |
| **Android (`TenderLK-android.apk`)** | `ubuntu-latest` | Rebuilt `lk.tender.app` `v1.3.0` (`versionCode 3`) |
| **Live HTTPS PWA** | GitHub Pages | Verified live at `https://jayasahan.github.io/tender-lk/` |

## 5. Physical-Device & Sri Lanka Local-Network Verification (User-Assisted)

Remote cloud runners do not run on your physical Sri Lankan hardware or ISP. Please verify on your own Sri Lankan connection:
1. **Windows PC:** Double-click `TenderLK-Setup.exe`, open Tender LK, tap **Crawl PROMISe Now**, and optionally enable Automatic Desktop Crawling.
2. **MacBook:** Test either `TenderLK-macOS-arm64.dmg` / `x64.dmg` or the free Apple Shortcut on your Sri Lankan Wi-Fi.
3. **iPhone / iPad:** Install the PWA (`Share → Add to Home Screen`), add the `Tender LK — Crawl PROMISe` Shortcut, and test direct crawl + Safari Share Sheet capture.
4. **Android Phone:** Install `TenderLK-android.apk` (`v1.3.0`) over v1.2 (confirming local data preservation) and tap **Crawl PROMISe Now**.


## v1.5.0 update
See [GEOGRAPHIC_INTELLIGENCE.md](GEOGRAPHIC_INTELLIGENCE.md), [SOURCE_QUALITY.md](SOURCE_QUALITY.md), [AI_ARCHITECTURE.md](AI_ARCHITECTURE.md), [AI_EVALUATION.md](AI_EVALUATION.md), [AMENDMENT_TRACKING.md](AMENDMENT_TRACKING.md) and [PERFORMANCE_BUDGETS.md](PERFORMANCE_BUDGETS.md).
Current metrics: 222 registered sources, 39 active connectors (38 returning data), 491 primary tenders (43 open), 209 archived, 60 planned, 101 awards, 9/9 provinces, 25/25 districts, Colombo share 25%, `closingAt` 30%, dataset `schemaVersion` `1.5.0`, IndexedDB v3, 101 passing tests.


## v1.6.0 Update
- **Brand & UX:** Official Folded T identity ([BRAND_GUIDELINES.md](BRAND_GUIDELINES.md)), animated paper-fold cold splash ([SPLASH_SCREEN.md](SPLASH_SCREEN.md)), subtle 4-color Gemini glow ([INTERACTION_DESIGN.md](INTERACTION_DESIGN.md)), and Vessa-inspired fluid shell ([UI_UX_GUIDELINES.md](UI_UX_GUIDELINES.md)).
- **Procurement Intelligence & Productivity:** Multilingual EN/SI/TA deadline extraction with provenance ([DEADLINE_EXTRACTION.md](DEADLINE_EXTRACTION.md)), Extraction Review Queue (`#/review`, [DOCUMENT_REVIEW.md](DOCUMENT_REVIEW.md)), Personal Tender Inbox (`#/inbox`, [TENDER_INBOX.md](TENDER_INBOX.md)), Unified Workspace & Quote Matrix ([TENDER_WORKSPACE.md](TENDER_WORKSPACE.md)), 5-format privacy-first briefs ([SHARING_AND_BRIEFS.md](SHARING_AND_BRIEFS.md)), local explainable personalization ([PERSONALIZATION.md](PERSONALIZATION.md)), and Gemini Concise/Detailed modes with cancellation ([AI_QUALITY.md](AI_QUALITY.md)).
- **Quality & Performance:** 12 lazy-loaded route chunks keeping initial JS at ~182.3 kB gzip (`<= 196 kB` budget), 117 passing automated tests across 23 files, zero additional recurring infrastructure cost ($0).
