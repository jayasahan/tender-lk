# Data Sources & Phase 1 Source Verification

## 1. Primary Target: PROMISe Sri Lanka e-GP (`https://www.promise.lk/`)

### Research Findings (Verified 26 Dec 2026)
- **Official Production Domain:** `https://www.promise.lk/` (`https://promise.lk/`), owned and operated by the e-GP Secretariat (E-GPS), Ministry of Finance, Sri Lanka.
- **Excluded Non-Production Hosts:** Raw-IP training/staging instances (e.g., `124.43.163.82:8080`) appearing in web indexes are strictly excluded.
- **Documented Public Routes:** PHP front-controller pattern (`?p=...&a=...`), including `https://promise.lk/?p=public_cont&a=view_proc_awarded_public` (awarded contracts) and `https://promise.lk/?p=front_cont&a=help2` (vendor guidelines).
- **Official Public API / OCDS Feed:** **None currently published.** OCDS and REST API support are referenced only in Ministry of Finance RFP clarifications for Sri Lanka's upcoming 2027 next-phase e-GP modernization.
- **Publication Schedule:** **No fixed publication schedule is documented.** Procuring Entities publish notices and addenda continuously on Sri Lankan working days.
- **Verified Remote Access Blocker:** DNS resolves `www.promise.lk` to Sri Lanka Telecom IP `124.43.177.184`, which drops/times out on TCP ports `80` and `443` from overseas cloud runners (both browser and CLI HTTP probes timed out). Because `promise.lk` could not be reached from the remote cloud network, its live DOM, pagination controls, and `robots.txt` could not be fetched remotely.

### Compliant Mitigation & Fallback Implemented
1. **First-Class PROMISe Connector (`scripts/connectors/promise.ts`):** Attempts compliant low-frequency HTTPS access on each scheduled sync. If unreachable or gated by a CAPTCHA/anti-bot check, it respects the restriction, logs the status transparently in `sync-status.json`, and preserves any previously ingested PROMISe records untouched.
2. **Authorized Local Browser Import (`ImportPromiseModal`):** Users in Sri Lanka can save any public PROMISe HTML table, CSV, or JSON export from their browser and import it directly into Tender LK's local IndexedDB.
3. **Run-From-Sri-Lanka CLI Option:** Running `npm run ingest` on a Sri Lankan network automatically uses `scripts/connectors/promise.ts` to populate live PROMISe records.

## 2. Live Official Source: Ministry of Finance Sri Lanka (`https://www.treasury.gov.lk/procurement/procurement-notices`)

- **Authority:** Ministry of Finance, Planning and Economic Development (the exact parent ministry operating PROMISe).
- **Access & Compliance:** `robots.txt` returns HTTP 404 (no crawl disallowances). Pages serve structured SSR JSON (`__NEXT_DATA__`) with 20 notices per page (167+ live notices indexed upstream) and direct public PDF attachments at `https://www.treasury.gov.lk/api/file/<uuid>`.
- **Extracted Data:** Procuring entity, title, description, publication/update timestamps, English/Sinhala/Tamil PDF links, and automated `pdf-parse` extraction of IFB/RFP reference numbers, closing dates, bid security, document fees, eligibility snippets, and contacts.

## 3. Live Official Source: World Bank Official Procurement Notices API — Sri Lanka

- **Endpoint:** `https://search.worldbank.org/api/v2/procnotices?format=json&project_ctry_name=Sri%20Lanka`
- **Access & Compliance:** Official public REST JSON API (zero HTML scraping). Covers Sri Lankan government procurements financed by IBRD/IDA (Ministry of Health, Ministry of Irrigation, Road Development Authority, Disaster Management Centre, etc.) including Invitations for Bids (IFBs), RFPs, General Procurement Notices (GPNs → Procurement Radar), and Contract Awards (`worldbank-lk-awards`).
- **Provenance Filter:** Every record is strictly verified to match `project_ctry_name: "Sri Lanka"` and links directly to `https://projects.worldbank.org/en/projects-operations/procurement-detail/<id>`.

## 4. Expanded v1.4.0 Verified Active Connectors (22 Active / 216 Registry Sources)

See [SOURCE_REGISTRY.md](SOURCE_REGISTRY.md), [NATIONAL_COVERAGE.md](NATIONAL_COVERAGE.md), and [SOURCE_COMPLIANCE.md](SOURCE_COMPLIANCE.md) for the complete matrix. Active verified HTTPS connectors span:

- **National Ministries & Agencies:** `treasury-lk`, `worldbank-lk`, `worldbank-lk-awards`, `epms-nprocom-plans`, `health-gov-lk`, `irrigation-gov-lk`, `sltda-gov-lk`, `boi-lk` *(degraded on generic link filter in latest run)*.
- **SOEs & Statutory Bodies:** `waterboard-lk`, `cecb-lk`, `spc-lk`.
- **Public Universities:** `uom-lk`, `cmb-ac-lk`, `sjp-ac-lk`, `ou-ac-lk`, `jfn-ac-lk`.
- **Provincial & Municipal Authorities:** `cmc-lk` (Colombo MC), `prda-sp-lk` (Southern Province PRDA), `np-gov-lk` (Northern PC), `ep-gov-lk` (Eastern PC POST table), `health-nw-lk` (PDHS North Western), `health-nc-lk` (PDHS North Central).

Non-active notable sources honestly classified rather than bypassed: `promise-lk` (cooldown, TCP timeout on overseas runners), `gazette-lk` (`manual-import-only`, public index redirects to `/auth`), `slpa-lk` (`restricted`, `robots.txt` `Disallow: /`), `ungm-lk` & `boc-lk` (`restricted`, HTTP 403), `airport-lk` & `nw-gov-lk` (`temporarily-unavailable`, TLS errors), `ceb-lk` (`under-verification`, 32 MB HTML + `Crawl-delay: 30`; successors `edl-lk` & `nso-lk` tracked), `ceypetco-lk` (`under-verification`, HTTP 401 API), `doa-gov-lk` (`under-verification`, generic Drive links), `uda-gov-lk` (`under-verification`, broken attachment hrefs), and 10 major newspapers (`manual-import-only` / `restricted`).


## v1.5.0 update
See [GEOGRAPHIC_INTELLIGENCE.md](GEOGRAPHIC_INTELLIGENCE.md), [SOURCE_QUALITY.md](SOURCE_QUALITY.md), [AI_ARCHITECTURE.md](AI_ARCHITECTURE.md), [AI_EVALUATION.md](AI_EVALUATION.md), [AMENDMENT_TRACKING.md](AMENDMENT_TRACKING.md) and [PERFORMANCE_BUDGETS.md](PERFORMANCE_BUDGETS.md).
Current metrics: 222 registered sources, 39 active connectors (38 returning data), 491 primary tenders (43 open), 209 archived, 60 planned, 101 awards, 9/9 provinces, 25/25 districts, Colombo share 25%, `closingAt` 30%, dataset `schemaVersion` `1.5.0`, IndexedDB v3, 101 passing tests.


## v1.6.0 Update
- **Brand & UX:** Official Folded T identity ([BRAND_GUIDELINES.md](BRAND_GUIDELINES.md)), animated paper-fold cold splash ([SPLASH_SCREEN.md](SPLASH_SCREEN.md)), subtle 4-color Gemini glow ([INTERACTION_DESIGN.md](INTERACTION_DESIGN.md)), and Vessa-inspired fluid shell ([UI_UX_GUIDELINES.md](UI_UX_GUIDELINES.md)).
- **Procurement Intelligence & Productivity:** Multilingual EN/SI/TA deadline extraction with provenance ([DEADLINE_EXTRACTION.md](DEADLINE_EXTRACTION.md)), Extraction Review Queue (`#/review`, [DOCUMENT_REVIEW.md](DOCUMENT_REVIEW.md)), Personal Tender Inbox (`#/inbox`, [TENDER_INBOX.md](TENDER_INBOX.md)), Unified Workspace & Quote Matrix ([TENDER_WORKSPACE.md](TENDER_WORKSPACE.md)), 5-format privacy-first briefs ([SHARING_AND_BRIEFS.md](SHARING_AND_BRIEFS.md)), local explainable personalization ([PERSONALIZATION.md](PERSONALIZATION.md)), and Gemini Concise/Detailed modes with cancellation ([AI_QUALITY.md](AI_QUALITY.md)).
- **Quality & Performance:** 12 lazy-loaded route chunks keeping initial JS at ~182.3 kB gzip (`<= 196 kB` budget), 117 passing automated tests across 23 files, zero additional recurring infrastructure cost ($0).
