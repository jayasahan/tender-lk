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
- **Access & Compliance:** Official public REST JSON API (zero HTML scraping). Covers Sri Lankan government procurements financed by IBRD/IDA (Ministry of Health, Ministry of Irrigation, Road Development Authority, Disaster Management Centre, etc.) including Invitations for Bids (IFBs), RFPs, REOIs, and Contract Awards.
- **Provenance Filter:** Every record is strictly verified to match `project_ctry_name: "Sri Lanka"` and links directly to `https://projects.worldbank.org/en/projects-operations/procurement-detail/<id>`.
