# Test & Verification Report — Tender LK

**Verification Date:** 26 December 2026  
**Environment:** Remote Linux Sandbox (Node.js 22, Vitest 2.1, ESLint 9, TypeScript 5.7, Vite 6, Chromium Browser QA)

## 1. Static Analysis & Build Verification

| Check | Command | Outcome |
| --- | --- | --- |
| Strict TypeScript Type Check | `npm run typecheck` (`tsc -b --noEmit`) | **PASS** (0 errors) |
| ESLint Static Linting | `npm run lint` (`eslint src scripts tests`) | **PASS** (0 errors, 0 warnings) |
| Live Dataset Integrity & Secret Guard | `npm run validate:data` | **PASS** (222 live records, 0 fixtures, 0 secrets) |
| Production Bundle Build | `npm run build` | **PASS** (`dist/assets/*.js`: 99.72 kB gzip, `*.css`: 3.87 kB gzip) |

## 2. Automated Unit, Security & UI Component Tests (`npm test`)

**Total:** 15 / 15 tests passed across 3 test files:

- `tests/ingestion.test.ts` (**7/7 PASS**):
  - SSRF allowlist & HTTPS-only URL enforcement
  - `Asia/Colombo` (UTC+05:30) 12h/24h date parsing
  - Next scheduled Colombo sync slot rollover (`08:00`, `12:00`, `18:00 LKT`)
  - Official notice fact extraction (IFB refs, bid security, fees, funding, email, closing date)
  - Labeled PROMISe HTML fixture table extraction & zero value fabrication
  - Treasury `__NEXT_DATA__` fixture parsing
  - Amendment & deadline extension detection + SHA-256 content hashing
- `tests/intelligence.test.ts` (**5/5 PASS**):
  - Business profile `Pursue` fit ranking & explainable dimensions
  - Excluded category immediate downgrade to `Low Fit`
  - Gemini prompt-injection `<UNTRUSTED_TENDER_DATA>` fencing
  - Public-only share summary isolation (zero private profile leakage)
  - Live `public/data/tenders.json` & `sync-status.json` verification
- `tests/ui.test.tsx` (**3/3 PASS**):
  - `TenderCard` accessible labels & save/compare/Gemini action callbacks
  - `ShareModal` public-only privacy notice & WhatsApp/Email URLs
  - `GeminiModal` Zero-Key Security Architecture banner & prompt preview

## 3. End-to-End Browser QA (Production Preview)

| Test Case | Viewport | Outcome |
| --- | --- | --- |
| Dashboard load & real live 222-tender rendering | Desktop `1280×800` | **PASS** (0 console errors) |
| Explore search (`CERT`) + Table/Card layout switcher | Desktop `1280×800` | **PASS** |
| Detail page verified-vs-AI separation, official PDF link, Ask Gemini & Share modals | Desktop `1280×800` | **PASS** |
| Public Share isolation (`#/share/treasury-208` hides Private Bid Workspace) | Desktop `1280×800` | **PASS** |
| Settings Dark/Light theme switching | Desktop `1280×800` | **PASS** |
| PWA `manifest.webmanifest` HTTP 200 JSON + 5-tab Mobile Bottom Bar | Mobile `390×844` | **PASS** (0 horizontal overflow) |

*Post-QA Fixes Applied:* Added immediate scroll-to-top on hash route transitions, balanced the 6-card KPI grid (`6/3/2` columns across breakpoints), and darkened dark-mode primary button background (`#057A55`) for stronger WCAG AA white-text contrast.

## 4. Untested / Known External Limitations

- **Live `promise.lk` remote scraping:** Unreachable (`TCP TimeoutError` on ports 80/443 to `124.43.177.184`) from overseas cloud runners; parser verified via labeled HTML fixtures (`tests/ingestion.test.ts`) and supported via browser-side `ImportPromiseModal` + local CLI execution from Sri Lanka.
- **Native mobile OS install banner & offline airplane mode on physical iOS/Android hardware:** Manifest, icons, and `sw.js` are verified over HTTP/HTTPS; final home-screen install should be verified directly on the user's phone once GitHub Pages is live.
