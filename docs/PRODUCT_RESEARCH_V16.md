# Tender LK v1.6 — Independent Product & Technical Research

**Date:** December 26, 2026  
**Baseline Audited:** Commit `4e1a516` (`v1.5.0` + fluid UI/UX shell), live deployment `https://jayasahan.github.io/tender-lk/`

---

## 1. Re-Established Production Baseline

Independently measured from the live repository, `public/data/*.json`, `npm run build`, `npm test`, and live multi-viewport browser QA (`1440×900` Light/Dark and `390×844` Mobile):

| Metric | v1.5.0 Reported | Current Live Baseline (`4e1a516`) | Notes |
|---|---:|---:|---|
| Registered sources (`config/sources.json`) | 222 | 222 | 39 active connectors (38 returning live data) |
| Primary procurement records (`tenders.json`) | 491 | 495 | +4 from latest unattended cloud sync |
| Verified open opportunities (`active` + `closing-soon`) | 43 | 43 | 22 active + 21 closing ≤ 7 days |
| Archived records (`archive-2020..2026.json`) | 209 | 209 | Historical closed records |
| Planned procurements (`planned.json`) | 60 | 60 | EPMS + World Bank GPN |
| Contract awards (`awards.json`) | 101 | 101 | World Bank + disclosed awards |
| Geographic coverage | 9/9 provinces, 25/25 districts | 9/9 provinces, 25/25 districts | Colombo share 25% (down from 64% in v1.4) |
| Overall `closingAt` rate (all 495 records) | 30% | 29% (145 / 495) | Includes 124 general notices & 73 awards |
| **Submission-bearing `closingAt` rate** | *unmeasured* | **39% (115 / 298)** | Denominator excludes `general-notice` & `contract-award` |
| Initial JS bundle (gzip) | 175.49 kB | 181.76 kB | Budget: `≤ 196 kB` gzip |
| CSS bundle (gzip) | 12.14 kB | 15.47 kB | Budget: `≤ 16 kB` gzip |
| Lazy Map chunk (gzip) | 9.99 kB | 9.99 kB | Budget: `≤ 25 kB` gzip |
| Automated tests | 101 (21 files) | 106 (22 files) | 100% passing |
| Latest cloud sync runtime | 89.1 s | 56.0 s | Well inside 480 s budget |

---

## 2. Critical Evaluation of Existing Weaknesses

### 2.1 Brand Identity & Perceived Commercial Maturity
- **Finding:** Tender LK still used a plain blue square with the letter `T` across the sidebar, topbar, favicon, manifest, and printable briefs. It lacked a recognizable vector mark, platform-specific icons (Windows `.ico`, macOS/Android adaptive/maskable icons, dark/monochrome variants), and a cohesive cold-launch experience.
- **Decision:** Design an original geometric **"Folded T"** SVG mark (a single folded sheet of procurement paper forming a crisp capital T) with primary Midnight Blue (`#102A56`), Sapphire (`#3478F6`), Highlight (`#87B9FF`), Pearl (`#F7F9FC`), and monochrome variants for Swiss Brutalism and Editorial themes. Build a deterministic asset generator (`scripts/generate-brand-assets.py`) producing all required PNG/ICO/SVG sizes (`16`–`1024px`) without bloating the initial JS bundle.

### 2.2 Closing-Date Denominator & Extraction Gaps
- **Finding:** Measuring `closingAt` across all 495 records (29%) conflates submission-bearing opportunities (298) with general notices (124) and contract awards (73). Even among the 298 submission-bearing records, only **39% (115/298)** had verified closing dates.
- **Root Causes Identified:**
  1. **HTML entities & formatting noise:** WordPress/Joomla sites (`ucsc-cmb-lk`, `cmb-ac-lk`, `jfn-ac-lk`) emit raw HTML entities (`&#8211;`, `&#038;`) and publish closing dates inside post body text or linked PDFs rather than listing titles.
  2. **Listing-only parsing:** High-volume sources (`health-gov-lk`: 26 missing, `np-gov-lk`: 21, `treasury-lk`: 18, `cmb-ac-lk`: 16, `mahaweli-gov-lk`: 13, `jfn-ac-lk`: 13, `spc-lk`: 13, `irrigation-gov-lk`: 12, `slhc-canberra-lk`: 12) often carry closing dates on their detail pages or first-page PDF attachments.
  3. **Multilingual & contextual dates:** Sinhala (`අවසන් දිනය`, `වැසෙන දිනය`, Sinhala month names) and Tamil (`இறுதித் திகதி`, `முடிவுத் திகதி`, Tamil month names) date strings were not parsed, and missing submission times were occasionally coerced to midnight or left without provenance evidence.
- **Decision:** Upgrade `scripts/lib/utils.ts` and `scripts/ingest.ts` with:
  - HTML entity decoding across all adapters.
  - Contextual date extraction distinguishing publication, document purchase, pre-bid, site visit, submission deadline, opening, award, and bid validity — with explicit `DateEvidence` (`rawText`, `sourceUrl`, `documentId`, `pageNumber`, `method`, `confidence`, `verifiedAt`) and `hasExplicitTime: boolean` so missing times are never silently treated as `00:00`.
  - Sinhala & Tamil month/keyword parsing.
  - Bounded detail-page + PDF enrichment (cached by content hash in `document-extract-cache.json`) and a lightweight **Extraction Review Queue** (`#/review`) for low-confidence/conflicting/missing-date active records.

### 2.3 Actionability, Triage & Lifecycle Continuity
- **Finding:** After each cloud sync, users had to scan Explore or Digests to figure out what actually changed since their last visit. Shortlisted tenders lived in a basic list while deep tools (notes, quotes, checklist, profitability, amendments) were scattered down a long `TenderDetailPage`.
- **Decision:**
  - Add a **Personal Tender Inbox** (`#/inbox`) tracking `lastVisitAt`, per-tender read/unread/dismissed state, material amendment resurfacing (by `contentHash` / `amendments.length`), bulk actions, undo, and a first-launch baseline so new users are not flooded with 495 false "unread" alerts.
  - Add a **Chronological Tender Timeline** on `TenderDetailPage` separating official procurement events from internal observations, plus an upgraded **Unified Tender Workspace** (`#/saved`) with stage filtering, real task/checklist progress (never an arbitrary "eligibility %" claim), and an upgraded **Supplier Quotation Comparison** matrix with comparable normalized totals and one-click handoff to `<BidEconomicsPanel />`.
  - Upgrade **Command Palette** (`⌘K` / `Ctrl+K`) with deterministic natural-language local query parsing (`"IT tenders in Galle"`, `"Closing this week"`, `"New tenders"`, `"Show amendments"`, `"Saved tenders"`).

### 2.4 Sharing Privacy & Professional Briefs
- **Finding:** `ShareModal` only supported a basic public link + text snippet. Users needed printable Executive, Assistant (delegation), Technical, and Comparison briefs with strict privacy previews.
- **Decision:** Upgrade `ShareModal` with 5 formats (Quick Share, Executive Brief, Assistant Brief, Technical Brief, Comparison Brief), live inclusion preview, explicit opt-in checkboxes for any private commercial data (off by default), and print-optimized CSS templates using the Folded T brand lockup.

### 2.5 AI Signal-to-Noise & Cost Discipline
- **Finding:** Calling Gemini on dashboard load or for routine counting/filtering wastes quota and slows rendering. Conversely, when users *do* invoke Gemini, structured executive answers (Conclusion, Supporting Evidence, Uncertainties, Risks, Next Actions, Official Citations) with Concise vs Detailed modes and safe confirmation-gated follow-up actions (add task, shortlist, calendar) provide genuine business value.
- **Decision:** Keep all dashboard counts, Inbox triage, Command Palette parsing, and local personalization 100% deterministic ($0, offline). Add subtle, hardware-friendly **Google-inspired 4-color Gemini Glow** microinteractions exclusively on AI actions (opt-outable in Settings, respects reduced-motion/transparency/high-contrast), `AbortController` cancellation for in-flight AI requests, Concise/Detailed modes, and structured evidence-first output.

### 2.6 Bundle Size & Performance Strategy
- **Finding:** Initial JS was `181.76 kB` gzip (`14.2 kB` below the `196 kB` ceiling) because only `GeographicMapPage` was lazy-loaded while 15 other pages were bundled eagerly.
- **Decision:** Code-split secondary routes via `React.lazy()` (`CalendarPage`, `AppearanceSettingsPage`, `AiSettingsPage`, `DownloadsDevicesPage`, `SourceCoveragePage`, `ProcurementRadarPage`, `ContractAwardsPage`, `CrawlPromisePage`, `WorkspacePages`, `TenderInboxPage`, `ExtractionReviewPage`, `GeminiChatPage`) so that **even with all v1.6 features**, initial JS drops significantly below `181.76 kB` and stays comfortably under `196 kB` gzip!

---

## 3. Feature Value vs. Cost Matrix

| Proposed v1.6 Addition | Business Value | Complexity | Runtime / Bundle Cost | Recurring Infra Cost | Decision |
|---|---|---|---|---|---|
| Folded T Brand Identity + Asset Pipeline | High (commercial credibility) | Low | ~1.8 kB inline SVG + cached icons | $0 | **Implement (Phase 2)** |
| Animated Paper-Fold Splash Screen | Medium-High (polish) | Low | ~2 kB CSS/TSX, cold-launch only | $0 | **Implement (Phase 3)** |
| Subtle 4-Color Gemini Glow Primitive | Medium (AI discoverability) | Low | ~1.5 kB CSS + pointer CSS vars | $0 | **Implement (Phase 3)** |
| Multilingual Contextual Date Extraction + Detail/PDF Enrichment | **Very High** (core data quality) | Medium | Ingestion CI only (+cached) | $0 | **Implement (Phase 4)** |
| Extraction Review Queue (`#/review`) | High (human-in-the-loop trust) | Low | Lazy chunk (~4 kB gzip) | $0 | **Implement (Phase 4)** |
| Personal Tender Inbox (`#/inbox`) | **Very High** (daily triage) | Medium | Lazy chunk (~5 kB gzip) | $0 | **Implement (Phase 5)** |
| Chronological Tender Timeline + Amendment Diffs | High (audit trail) | Low | Inline on detail page (~2 kB) | $0 | **Implement (Phase 5)** |
| Spotlight NL Command Palette Upgrade | High (speed) | Low | ~1.5 kB deterministic parser | $0 | **Implement (Phase 5)** |
| Unified Workspace + Evidence Checklist + Quote Matrix | **Very High** (bid prep) | Medium | Lazy chunk (~6 kB gzip) | $0 | **Implement (Phase 6)** |
| Multi-Format Sharing Briefs + Privacy Preview | High (team delegation) | Medium | Print CSS + modal (~3 kB) | $0 | **Implement (Phase 6)** |
| Local Explainable Personalization | Medium-High (discovery) | Low | ~1.5 kB local scorer | $0 | **Implement (Phase 6)** |
| Gemini Concise/Detailed, Abort & Follow-up Actions | High (AI utility) | Low | ~1.5 kB | $0 (BYOK) | **Implement (Phase 7)** |
| Route-Level Lazy Loading | **Very High** (speed & budget) | Low | **Saves ~40–60 kB gzip initial JS** | $0 | **Implement (Phase 7)** |
