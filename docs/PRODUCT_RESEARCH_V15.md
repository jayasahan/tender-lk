# Product & Technical Research — Tender LK v1.5.0

**Research Date:** 26 December 2026  
**Baseline Audited:** Commit `b041cbc` (`v1.4.0`, live at `https://jayasahan.github.io/tender-lk/`)

## 1. Independently Re-Measured v1.4.0 Baseline

| Metric | Previous Report | Re-Measured Reality (`b041cbc`) | Finding |
| --- | --- | --- | --- |
| Registry sources (`config/sources.json`) | 216 | 216 (`active: 22`, `discovered: 149`, `under-verification: 13`, `temporarily-unavailable: 14`, `manual-import-only: 13`, `restricted: 5`) | 149 discovered portals remain untapped |
| Active connectors | 22 (`21 ok`, `1 degraded`) | 22 (`21 HTTP 200 ok`, `boi-lk` `empty-result`) | Realistic path to 35–42+ genuine connectors |
| Primary tenders | 346 | 346 (`active: 7`, `closingSoon: 0`, `archived: 188`) | **264 / 346 (76%) lack `closingAt`** |
| Planned procurements | 60 | 60 | Strong baseline (ePMS + WB GPNs) |
| Contract awards | 101 | 101 | Incomplete coverage disclosed honestly |
| Provinces / Districts with live data | 9/9 provinces, 22/25 districts | 9/9 provinces, 22/25 districts | Zero-data districts: **Kalutara, Mullaitivu, Badulla**; zero-live-tender also: **Polonnaruwa, Kegalle** |
| Colombo district assignment | Not measured | **221 / 346 (64%)** | **Bug:** `sriLankaGeography.ts` falls back to headquarters `officeDistrict` even for national ministries |
| Missing district | Not measured | 6 / 346 (2%) | Inflated artificially by the Colombo fallback |
| Initial JS bundle | 161.08 kB gzip | 569.81 kB raw / **161.08 kB gzip** | Must lazy-load map geometry & UI |
| CSS bundle | 12.12 kB gzip | 66.26 kB raw / **12.12 kB gzip** | Good headroom |
| Automated tests | 82 passing (16 files) | 82 passing (16 files) | Preserve 100% + add v1.5 suites |
| Cloud sync runtime | 25.51s | 25.51s (`run 51969862944`) | Ample room inside 8-min budget |

## 2. Independent Feature & Architecture Evaluation Matrix

| Proposed Capability | User Value | Complexity | Maintenance | Runtime / Bundle Cost | Data Availability | Operating Cost | Decision |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Interactive SVG Sri Lanka Map (`#/map`) from geoBoundaries ODbL 1.0 TopoJSON** | High | Medium | Low (static build-time asset) | Lazy chunk + ~20–35 kB gzip geometry | Verified (`LKA-ADM2-46371173`, 25 districts, 89 shared arcs) | \$0 | **BUILD** |
| **Static Verified Infrastructure Dataset (SLPA, CFHC, CAASL/OurAirports)** | High | Low | Low (periodic refresh) | ~5 kB JSON lazy-loaded | Verified Wikidata CC0 + OurAirports Public Domain | \$0 | **BUILD** |
| **Google Maps / Mapbox / Leaflet tiles** | Low incremental | Low | High (API keys/quotas) | Heavy JS + external requests | External tile dependency | Potential billing | **REJECT** |
| **Local Haversine Distance + Google Maps Directions URL + Logistics Cost Calculator** | High | Low | Very Low | Tiny pure TS module | User-entered road km & rates | \$0 | **BUILD** |
| **Paid Routing / Distance Matrix API** | Medium | Low | High | Network calls per tender | Requires billing account | Chargeable | **REJECT** |
| **Fix Colombo Fallback + Multi-District Rich Geography** | Critical | Low | Low | Zero extra bundle | Immediate fix across all records | \$0 | **BUILD** |
| **Recover DOA (Drive OCR), CEB (Bounded Stream), Add Embassies + Verified Gov/Uni Portals** | Critical | Medium | Medium (circuit breakers + quality checks) | Cached SHA-256 doc extracts; stays well under 8 min | Live-verified HTTPS endpoints | \$0 | **BUILD** |
| **Permanent Document Extract Cache (`document-extract-cache.json`)** | High | Low | Very Low | Prevents re-downloading/re-OCRing unchanged files | Immediate | \$0 | **BUILD** |
| **Local BM25 Retrieval + Deterministic Exact Stats for Gemini** | High | Low | Low | ~2 kB pure TS | Uses existing JSON | \$0 (cuts token usage) | **BUILD** |
| **External Vector DB / Embedding API** | Low at <1,000 records | High | High | External infra + API quota | Adds network latency & cost | Potentially paid | **REJECT** |
| **On-Demand Structured Opportunity Decision Brief (`Analyse Opportunity`)** | High | Medium | Low | Hash-cached in IndexedDB `aiCache` | Works with BYOK or Web Handoff | \$0 (BYOK free tier) | **BUILD** |
| **Bid Profitability Calculator (Private)** | High | Low | Very Low | Small lazy/local component | User-entered inputs | \$0 | **BUILD** |
| **Critical Dates, `.ics` Export & Amendment Diffs** | High | Low | Low | Pure TS extractor + calendar hook | Extracted from notices/PDFs | \$0 | **BUILD** |
| **10-Stage Personal Workflow + Saved Searches + Watched Regions + Backup v2** | High | Low | Low | Extends existing IndexedDB | Local only | \$0 | **BUILD** |
| **Separate AI Chat UIs per Page** | Negative (clutter) | High | High | Bundle bloat | Duplicates `GeminiChatPage` | \$0 | **SIMPLIFY** — use one shared client/chat + modal/brief |
| **Rebuilding Windows/macOS Native Installers in v1.5** | Low vs Cloud PWA | High | High | CI runner time & unsigned warnings | Optional `v1.3.1` remains available | \$0 | **PAUSE** — parameterize `release-artifacts.yml` to manual-only |

## 3. Critical Review of Existing v1.4.0 Implementation

- **Strengths to preserve:** Enhanced Apple Liquid Glass Light default, 6 themes, live top-right `Asia/Colombo` clock, expandable grid calendar, modular `scripts/adapters/`, SSRF guards, circuit breakers, zero-fixture/zero-secret validator, and offline-capable GitHub Pages hosting.
- **Misleading analytics fixed in v1.5:**
  - `64%` of primary tenders attributed to `Colombo` simply because national ministries sit in Colombo/Battaramulla. Fixed by keeping HQ in `officeLocation` and leaving `district = null` (`locationScope = 'unknown'` or `'nationwide'`) unless the work/delivery text names a district/locality.
  - `76%` missing closing dates caused by minimal PDF/image fact extraction. Mitigated via bounded cached PDF extraction, DOA Google Drive OCR, and multi-format date parsing (`DD.MM.YYYY`, `DD/MM/YYYY`, `DD Month YYYY`).
- **Unnecessary/weak AI patterns removed:**
  - `geminiClient.ts` previously sent raw retrieved blocks without deterministic dataset totals, risking sample-counting hallucinations. v1.5 injects `<LOCAL_VERIFIED_STATS>` computed locally before calling Gemini.
  - Missing `aiCache` meant repeated requests for unchanged tenders wasted free-tier quota. Added IndexedDB hash-keyed cache (`PROMPT_VERSION` + `contentHash` + `amendmentsHash` + `profileConsentHash`).
- **Data-use & Privacy Terms Review — Google AI Studio / Gemini API Free Tier (Effective March 23, 2026):**
  - Under **Unpaid Services** (Google AI Studio / Free Tier Gemini API quota), Google's published Terms state that submitted inputs and generated outputs **may be used to provide, improve, and develop Google products and machine learning technologies**, and human reviewers may read, annotate, and process API content (disconnected from account/key/project). Google explicitly warns: *"Do not submit sensitive, confidential, or personal information to the Unpaid Services."*
  - Consequently, Tender LK v1.5 defaults **every** private data consent toggle (`includeProfileConsent`, `includePrivateNotesConsent`, `includeEconomicsConsent`, `includeLocationsConsent`) to **`false`**, displays this notice prominently before enabling private context, and keeps all private costs, quotations, notes, and warehouse locations local-only by default.
  - *Note:* Google AI Pro consumer subscriptions do not automatically grant paid/private developer API credits.

## 4. Infrastructure Verification

- Zero Google Cloud billing, zero Firebase, zero paid mapping/routing APIs, zero vector databases, zero paid OCR/scraping proxies.
- All map assets are pre-built locally from `geoBoundaries` (`ODbL 1.0`), Wikidata (`CC0`), and OurAirports (`Public Domain`) and served statically from GitHub Pages with Service Worker offline caching.
