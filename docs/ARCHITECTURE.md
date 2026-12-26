# System Architecture — Tender LK v1.4.0

Tender LK is a **zero-cost, zero-billing, cloud-first Progressive Web App (PWA)** powered by GitHub Free, GitHub Pages, free public GitHub Actions runners (`ubuntu-latest`), client-side IndexedDB, and optional BYOK Google AI Studio Gemini chat.

```mermaid
flowchart LR
  subgraph Registry["Source Registry (config/sources.json — 216 Sources)"]
    NAT["National Ministries & Agencies\n(Treasury, Health, Irrigation, SLTDA, BOI)"]
    SOE["SOEs & Universities\n(Water Board, CECB, SPC, UoM, UOC, USJ, OUSL, UJ)"]
    REG["Provincial & Municipal\n(PRDA-SP, Northern PC, Eastern PC, CMC, PDHS NW/NC)"]
    INT["APIs & Plans\n(World Bank Notices/GPNs/Awards, ePMS MPPs)"]
    OPT["Optional Local Only\n(PROMISe via v1.3.1 Android/Desktop)"]
  end

  subgraph CI["GitHub Actions (08:00, 12:00, 18:00 LKT + Sun Weekly)"]
    ADP["Modular Adapters\n(scripts/adapters/*, concurrency=4)"]
    OCR["Doc Intelligence\n(pdf-parse -> pdftotext -> Tesseract eng/sin/tam)"]
    DED["Two-Pass Deduplicator\n(citations + fieldConflicts)"]
    VAL["validate-dataset.ts\n(Registry, Schema, 0 Fixtures, 0 Secrets)"]
  end

  subgraph GH["GitHub Free (jayasahan/tender-lk)"]
    DATA["public/data/*.json\ntenders, archive-YYYY, planned, awards, sources-coverage, search-index"]
    PAGES["GitHub Pages (HTTPS)\njayasahan.github.io/tender-lk"]
  end

  subgraph Client["User Device (Desktop / Tablet / Mobile PWA)"]
    SW["Service Worker (tender-lk-v1.4.0)"]
    PWA["React 19 + 6-Theme Liquid Glass UI\nRadar, Awards, Coverage, Calendar"]
    IDB["Private IndexedDB\nNotes, Profiles, Shortlist, Chat"]
    GEM["Gemini BYOK SSE / AI Pro Handoff"]
  end

  NAT & SOE & REG & INT --> ADP
  ADP --> OCR --> DED --> VAL --> DATA --> PAGES
  PAGES --> SW --> PWA
  PWA <--> IDB
  OPT -.->|"Optional local import"| IDB
  PWA --> GEM
```

## Key Architectural Decisions

| Layer | Technology | Rationale |
| --- | --- | --- |
| Primary Product | Cloud-hosted React 19 + TypeScript + Vite 6 PWA | Zero installation required; works even when PROMISe is down or user's PC is off |
| Source Registry | `config/sources.json` (216 real URLs, 22 active) | Strict separation between discovered backlog, restricted sources, and active HTTPS connectors |
| Data Partitioning | `tenders.json`, `archive-YYYY.json`, `planned.json`, `awards.json`, `sources-coverage.json`, `search-index.json` | Keeps initial PWA boot fast while preserving historical closed records |
| Compliance & SSRF | `httpClient.ts` + `circuitBreaker.ts` | Honors `robots.txt`, crawl delays, ETag caching, 8 MB cap, SSRF IP blocks, and cooldowns |
| Document OCR | `pdf-parse` + Poppler (`pdftotext`/`pdftoppm`) + Tesseract (`eng`, `sin`, `tam`) | Zero-cost multilingual text extraction on `ubuntu-latest` runners |
| Deduplication | `deduplicator.ts` | Merges corroborated notices cleanly without hiding conflicting deadlines/fees |
| Private State | Browser IndexedDB + `localStorage` | Bookmarks, Radar watchlist, profiles, notes, and chat never touch GitHub |
| Local Crawlers | Optional `v1.3.1` Android APK / Windows / macOS / Shortcut | Supplementary Sri Lankan network access strictly for `promise.lk` |


## v1.5.0 update
See [GEOGRAPHIC_INTELLIGENCE.md](GEOGRAPHIC_INTELLIGENCE.md), [SOURCE_QUALITY.md](SOURCE_QUALITY.md), [AI_ARCHITECTURE.md](AI_ARCHITECTURE.md), [AI_EVALUATION.md](AI_EVALUATION.md), [AMENDMENT_TRACKING.md](AMENDMENT_TRACKING.md) and [PERFORMANCE_BUDGETS.md](PERFORMANCE_BUDGETS.md).
Current metrics: 222 registered sources, 39 active connectors (38 returning data), 491 primary tenders (43 open), 209 archived, 60 planned, 101 awards, 9/9 provinces, 25/25 districts, Colombo share 25%, `closingAt` 30%, dataset `schemaVersion` `1.5.0`, IndexedDB v3, 101 passing tests.
