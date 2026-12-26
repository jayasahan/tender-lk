# Test & Verification Report — Tender LK v1.3.0

**Verification Date:** 26 December 2026  
**Environment:** Remote Linux Sandbox (Node.js 22, Vitest 2.1, ESLint 9, TypeScript 5.7, Vite 6, Capacitor 8, Python Playwright Chromium) + GitHub Actions Free Public Matrix (`windows-latest`, `macos-latest`, `ubuntu-latest`)

## 1. Static Analysis, Security & Build Verification

| Check | Command / Mechanism | Outcome |
| --- | --- | --- |
| Strict TypeScript Type Check | `npm run typecheck` (`tsc -b --noEmit`) | **PASS** (0 errors) |
| ESLint Static Linting | `npm run lint` (`eslint src scripts tests`) | **PASS** (0 errors, 0 warnings) |
| Live Dataset Integrity & Secret Guard | `npm run validate:data` | **PASS** (222 live records, 3 sources, 0 fixtures, 0 secrets) |
| Apple Shortcut Plist Validation | `node scripts/build-apple-shortcut.mjs` + Python `plistlib` | **PASS** (10 valid actions, 0 credentials) |
| Production PWA Bundle Build | `npm run build` | **PASS** (unified 6-theme + motion CSS: `10.12 kB` gzip; JS: `144.64 kB` gzip) |

## 2. Automated Unit, Security & UI Component Tests (`npm test`)

**Total:** **52 / 52 tests passed** across 9 test files:
- `tests/v13.test.ts` (**9/9 PASS**): Unmodified v1.2→v1.3 migration to Apple Liquid Glass Light Enhanced; preservation of intentionally chosen themes; `data-glass-intensity` (`subtle`/`balanced`/`enhanced`); pre-paint `theme-init.js` default; Electron Windows & macOS runtime detection; least-privilege Windows Task Scheduler XML & macOS LaunchAgent plist generation; credential-free Apple Shortcut plist verification; GitHub Release artifact classifier & semver; reduced-motion View Transition bypass.
- `tests/v13-ui.test.tsx` (**2/2 PASS**): `AppearanceSettingsPage` Glass Intensity controls; `DownloadsDevicesPage` rendering all 4 platform sections with live GitHub Release artifact links.
- `tests/v12.test.ts` (**12/12 PASS**) & `tests/v12-ui.test.tsx` (**3/3 PASS**)
- `tests/v11.test.ts` (**8/8 PASS**) & `tests/v11-ui.test.tsx` (**3/3 PASS**)
- `tests/ingestion.test.ts` (**7/7 PASS**), `tests/intelligence.test.ts` (**5/5 PASS**), `tests/ui.test.tsx` (**3/3 PASS**)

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
