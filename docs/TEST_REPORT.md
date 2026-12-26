# Test & Verification Report — Tender LK v1.1.0

**Verification Date:** 26 December 2026  
**Environment:** Remote Linux Sandbox (Node.js 22, Vitest 2.1, ESLint 9, TypeScript 5.7, Vite 6, Capacitor 8, GitHub Actions CI/CD, Chromium Browser QA)

## 1. Static Analysis, Security & Build Verification

| Check | Command / Mechanism | Outcome |
| --- | --- | --- |
| Strict TypeScript Type Check | `npm run typecheck` (`tsc -b --noEmit`) | **PASS** (0 errors) |
| ESLint Static Linting | `npm run lint` (`eslint src scripts tests`) | **PASS** (0 errors, 0 warnings) |
| Live Dataset Integrity & Secret Guard | `npm run validate:data` | **PASS** (222 live records, 0 fixtures, 0 secrets) |
| Production PWA Bundle Build | `npm run build` | **PASS** (`dist/assets/*.js`: 127.63 kB gzip, `*.css`: 3.89 kB gzip) |
| Gemini Developer API CORS Check | Live `OPTIONS` to `generativelanguage.googleapis.com/v1beta/models` | **PASS** (`HTTP/2 200`, `access-control-allow-origin: https://jayasahan.github.io`, `x-goog-api-key` permitted) |
| Strict Content Security Policy | `<meta http-equiv="Content-Security-Policy">` in `index.html` | **VERIFIED** (allowlists only `'self'`, Gemini API, GitHub API, PROMISe) |

## 2. Automated Unit, Security & UI Component Tests (`npm test`)

**Total:** **26 / 26 tests passed** across 5 test files:

- `tests/ingestion.test.ts` (**7/7 PASS**): SSRF URL allowlisting, `Asia/Colombo` 12h/24h date parsing, 08:00/12:00/18:00 LKT slot rollover, notice fact extraction, labeled PROMISe HTML fixture parsing, Treasury `__NEXT_DATA__` fixture parsing, amendment & deadline diffing.
- `tests/intelligence.test.ts` (**5/5 PASS**): Business profile `Pursue` fit ranking, excluded-category downgrade, `<UNTRUSTED_TENDER_DATA>` prompt-injection fencing, public-only share isolation, live `public/data/tenders.json` non-fixture verification.
- `tests/v11.test.ts` (**8/8 PASS**):
  - Imported HTML script/iframe/event-handler/`javascript:` sanitization
  - Universal PROMISe HTML parsing & pagination discovery (`parsePromisePageUniversal`)
  - CAPTCHA detection without bypass
  - Quoted CSV import + cross-source duplicate linking without destructive merge
  - GitHub PR sync secret-leak & fixture rejection (`sanitizePublicRecordsForGitHub`)
  - Gemini BYOK session-only default storage, explicit opt-in persist, complete removal
  - Gemini header-only `x-goog-api-key` model discovery (never in URL), invalid key (`401`), and quota exhaustion (`429`) handling
  - Bounded retrieval-grounded chat & clickable citation extraction
- `tests/ui.test.tsx` (**3/3 PASS**): `TenderCard`, `ShareModal`, `GeminiModal`.
- `tests/v11-ui.test.tsx` (**3/3 PASS**): `CrawlPromisePage`, `AiSettingsPage`, `GeminiChatPage`.

## 3. Cloud Deployment, Android APK & Unattended Scheduler Verification

| Pipeline | Verification Scope | Outcome |
| --- | --- | --- |
| Scheduled Cloud Sync (`.github/workflows/scheduled-sync.yml`) | Live unattended GitHub Actions run (`51923957293`) | **PASS** (49s ingest → commit → 32s Pages redeploy) |
| GitHub Pages PWA (`.github/workflows/deploy-pages.yml`) | Live HTTPS v1.1.0 deployment at `https://jayasahan.github.io/tender-lk/` | **VERIFIED** |
| Capacitor Android APK (`.github/workflows/build-android-apk.yml`) | Gradle build & GitHub Release `v1.1.0` APK upload (`TenderLK-android.apk`) | **VERIFIED ON GITHUB ACTIONS** *(local VM Gradle hit Maven Central HTTP 429 rate-limit; CI runner compiles cleanly)* |

## 4. Physical-Device & Sri Lanka Local-Network Verification (User-Assisted)

The following tests require your physical phone or Windows PC connected to a Sri Lankan internet connection and were **not** executed remotely:

1. **Android Physical Device (`TenderLK-android.apk`):** Install APK from GitHub Releases `v1.1.0`, connect to Sri Lankan mobile/Wi-Fi (no VPN), tap **Crawl PROMISe Now**, verify live PROMISe parsing & cancellation.
2. **iOS Physical Device (Apple Shortcut):** Create `Tender LK Crawl PROMISe` per `docs/IOS_SETUP.md`, run from Safari PWA, and verify 1-tap clipboard import.
3. **Windows PC Local Crawler:** Run `scripts/windows/install-windows-crawler.ps1` and `run-promise-crawl.ps1` on your Windows machine in Sri Lanka.
4. **Live Google AI Studio BYOK Key:** Paste your own free-tier key from `https://aistudio.google.com/apikey` into **AI & API Key** (`#/ai-settings`) and click **Test Connection** & **Discover Live Models**.
