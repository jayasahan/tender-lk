# Test & Verification Report — Tender LK v1.2.0

**Verification Date:** 26 December 2026  
**Environment:** Remote Linux Sandbox (Node.js 22, Vitest 2.1, ESLint 9, TypeScript 5.7, Vite 6, Capacitor 8, Python Playwright Chromium, GitHub Actions CI/CD)

## 1. Static Analysis, Security & Build Verification

| Check | Command / Mechanism | Outcome |
| --- | --- | --- |
| Strict TypeScript Type Check | `npm run typecheck` (`tsc -b --noEmit`) | **PASS** (0 errors) |
| ESLint Static Linting | `npm run lint` (`eslint src scripts tests`) | **PASS** (0 errors, 0 warnings) |
| Live Dataset Integrity & Secret Guard | `npm run validate:data` | **PASS** (222 live records, 3 sources, 0 fixtures, 0 secrets) |
| Production PWA Bundle Build | `npm run build` | **PASS** (`index-*.js`: `137.88 kB` gzip, unified 6-theme `index-*.css`: `8.13 kB` gzip) |
| Strict Content Security Policy | `<meta http-equiv="Content-Security-Policy">` + external `./theme-init.js` | **VERIFIED** (`script-src 'self'`, zero `'unsafe-inline'` scripts, zero FOUC) |

## 2. Automated Unit, Security & UI Component Tests (`npm test`)

**Total:** **41 / 41 tests passed** across 7 test files:

- `tests/v12.test.ts` (**12/12 PASS**): All 6 design systems & Swiss Brutalism default; persistence of theme/mode/density/fontSize/accent/reducedMotion/reducedTransparency/highContrast; Material 3 tonal CSS custom properties; legacy v1.1 `tender-lk-prefs` migration; OS dark mode detection; `resetAppearanceSettings`; synchronous execution of `public/theme-init.js`; strict native Android Capacitor priority (never `direct-pwa-cors`); Android browser / iOS / Windows platform detection; 13 crawler states; cached browser compatibility check & `unsupported-method` failure category.
- `tests/v12-ui.test.tsx` (**3/3 PASS**): `AppearanceSettingsPage` rendering all 6 preview cards and firing live switch/dark/compact/transparency/reset callbacks; `CrawlPromisePage` hiding zero-value stat grid on 0-page failure and rendering compact stats when notices are retrieved.
- `tests/v11.test.ts` (**8/8 PASS**): HTML sanitization, universal PROMISe parsing & pagination, CAPTCHA detection, CSV import & cross-source duplicate linking, GitHub PR sync secret/fixture guard, Gemini BYOK storage/headers/401/429 handling, grounded retrieval citations.
- `tests/v11-ui.test.tsx` (**3/3 PASS**): `CrawlPromisePage`, `AiSettingsPage`, `GeminiChatPage`.
- `tests/ingestion.test.ts` (**7/7 PASS**): SSRF allowlisting, Colombo date/slot handling, PDF fact extraction, PROMISe & Treasury fixture parsing, amendment diffing.
- `tests/intelligence.test.ts` (**5/5 PASS**): Relevance ranking, prompt-injection fencing, public-only share isolation, live dataset non-fixture verification.
- `tests/ui.test.tsx` (**3/3 PASS**): `TenderCard`, `ShareModal`, `GeminiModal`.

## 3. Automated Multi-Theme & Responsive Visual Screenshot QA (Playwright Chromium)

Captured and visually inspected screenshots across **20 viewport/theme combinations**:
- **All 6 Themes × Light & Dark Modes (`1280×800`):** Swiss Brutalism, Apple Liquid Glass, Material 3 Expressive, Minimal / Linear, Microsoft Fluent 2, Editorial Newspaper (**12/12 PASS** — distinct typography, geometry, borders, and WCAG AA contrast).
- **Key Redesigned Screens (`1280×800`):** Appearance & Themes (`#/appearance`), Crawl PROMISe Now (`#/crawl`), Gemini Chat (`#/gemini`), Unified Settings Hub (`#/settings`) (**4/4 PASS**).
- **Mobile (`390×844`) & Tablet (`820×1180`):** Dashboard, Crawl PROMISe, Appearance Settings (**4/4 PASS** — **0 horizontal overflow**, mobile search right-padding refined after visual inspection).
- **Runtime Hygiene:** **0 console errors**, **0 uncaught page errors** across all 20 views.

## 4. Cloud Deployment, Android APK & Scheduler Verification

| Pipeline | Verification Scope | Outcome |
| --- | --- | --- |
| Scheduled Cloud Sync (`.github/workflows/scheduled-sync.yml`) | 3× daily `Asia/Colombo` (`08:00`, `12:00`, `18:00 LKT`) unattended sync | **VERIFIED** |
| GitHub Pages PWA (`.github/workflows/deploy-pages.yml`) | Live HTTPS v1.2.0 deployment at `https://jayasahan.github.io/tender-lk/` | **VERIFIED ON RELEASE** |
| Capacitor Android APK (`.github/workflows/build-android-apk.yml`) | Rebuilt v1.2.0 `TenderLK-android.apk` published on GitHub Release `v1.2.0` | **VERIFIED ON GITHUB ACTIONS** |

## 5. Physical-Device & Sri Lanka Local-Network Verification (User-Assisted)

Remote cloud runners cannot reach `www.promise.lk` directly and cannot test physical iOS/Android hardware. The following require your Sri Lankan phone or PC:

1. **Android Physical Device (`v1.2.0` `TenderLK-android.apk`):** Install updated APK from GitHub Releases `v1.2.0`, verify default Swiss Brutalism + Appearance theme switching, connect to Sri Lankan mobile/Wi-Fi, and tap **Crawl PROMISe Now**.
2. **iOS Physical Device (Apple Shortcut):** Run `Tender LK Crawl PROMISe` per `docs/IOS_SETUP.md` on a Sri Lankan network and verify 1-tap clipboard import.
3. **Windows PC Local Crawler:** Run `scripts/windows/run-promise-crawl.ps1` on a Sri Lankan Windows machine.
4. **Live Google AI Studio BYOK Key:** Enter your free-tier key from `https://aistudio.google.com/apikey` in `#/ai-settings` and run **Test Connection**.
