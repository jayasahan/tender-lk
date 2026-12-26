# National Procurement Coverage

Tender LK distinguishes strictly between **registry coverage** (official portals catalogued in `config/sources.json`) and **live data coverage** (real notices, plans, or awards retrieved from verified HTTPS sources).

## Snapshot (Verified 2026-12-26)

- **Provinces with live data:** **9 / 9**
- **Districts with live data:** **22 / 25** (inferred from active institutional portals and project locations inside national notices)
- **Live dataset totals:** **346** primary notices, **188** archived notices (`archive-2020.json`–`archive-2026.json`), **60** planned procurements (`planned.json`), **101** contract awards (`awards.json`).

| Province | Registry Sources | Active Connectors | Live Tender Records | Planned Items | Awards |
| --- | ---: | ---: | ---: | ---: | ---: |
| Western | 27 | 5 | 397 | 20 | 43 |
| Southern *(priority)* | 29 | 1 | 18 | 2 | 16 |
| Central | 14 | 0 | 12 | 3 | 5 |
| Northern | 16 | 2 | 45 | 1 | 6 |
| Eastern | 12 | 1 | 39 | 4 | 5 |
| North Western | 11 | 1 | 27 | 2 | 3 |
| North Central | 11 | 1 | 12 | 2 | 8 |
| Uva | 12 | 0 | 1 | 0 | 2 |
| Sabaragamuwa | 11 | 0 | 1 | 3 | 1 |

*Note:* Regional record counts sum across both `tenders.json` and `archive-YYYY.json` plus any project-location mentions from national portals (Treasury LK, World Bank, Health, Irrigation, Water Board). A province with `0` active provincial connectors still appears with live data where national institutions publish tenders for works inside that province.

## Remaining Coverage Gaps

- **PROMISe (`promise.lk`):** TCP timeout from overseas cloud runners (`124.43.177.184`). Accessible optionally via the Sri Lankan local network crawlers (`v1.3.1` Android APK / Windows / macOS).
- **Government Gazette (`documents.gov.lk`):** PDF proxy serves files, while the public index redirects to `/auth`.
- **CEB & Successors:** `ceb.lk` serves a 32 MB HTML page with `Crawl-delay: 30`; successor entities **EDL** (`edl-lk`) and **NSO** (`nso-lk`) are tracked in the registry.
- **District portals with HTTP-only or TLS errors:** Left disabled (`manual-import-only` or `temporarily-unavailable`) until upstream HTTPS/certificates are valid.


## v1.5.0 update
See [GEOGRAPHIC_INTELLIGENCE.md](GEOGRAPHIC_INTELLIGENCE.md), [SOURCE_QUALITY.md](SOURCE_QUALITY.md), [AI_ARCHITECTURE.md](AI_ARCHITECTURE.md), [AI_EVALUATION.md](AI_EVALUATION.md), [AMENDMENT_TRACKING.md](AMENDMENT_TRACKING.md) and [PERFORMANCE_BUDGETS.md](PERFORMANCE_BUDGETS.md).
Current metrics: 222 registered sources, 39 active connectors (38 returning data), 491 primary tenders (43 open), 209 archived, 60 planned, 101 awards, 9/9 provinces, 25/25 districts, Colombo share 25%, `closingAt` 30%, dataset `schemaVersion` `1.5.0`, IndexedDB v3, 101 passing tests.
