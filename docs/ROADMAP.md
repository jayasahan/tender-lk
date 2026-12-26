# Roadmap

## Completed in v1.4.0
- Centralized 216-source nationwide registry (`config/sources.json`) covering all 9 provinces and 25 districts.
- 22 active verified HTTPS connectors across national ministries, SOEs, universities, provincial councils, municipal councils, World Bank API, and ePMS Master Procurement Plans.
- Zero-cost multilingual OCR pipeline (`pdf-parse` → `pdftotext` → Tesseract `eng+sin+tam`).
- Procurement Radar (`#/radar`), Contract Awards (`#/awards`), Source Coverage 9×25 matrix (`#/coverage`), cross-source deduplication with conflict tracking, and expanded Gemini Chat scopes.

## Next Milestones (v1.5+)
- **PROMISe v2 / 2027 OCDS API Integration:** Plug in official OCDS/REST endpoints once launched by the Ministry of Finance e-GP modernization program.
- **Promote Backlog & Under-Verification Connectors:** Review and promote `discovered` (149) and `under-verification` (13) sources including **EDL** / **NSO** (CEB successor entities), Google Drive OCR title extraction for `doa-gov-lk`, and additional provincial/district councils.
- **Government Gazette Automated Index:** Re-evaluate `documents.gov.lk` if an unauthenticated public index feed becomes available (without bypassing `/auth`).
- **Local Deadline Notifications & Encrypted Backups:** Optional WebCrypto AES-GCM backup encryption and in-app 48-hour closing reminders for shortlisted tenders.


## v1.5.0 update
See [GEOGRAPHIC_INTELLIGENCE.md](GEOGRAPHIC_INTELLIGENCE.md), [SOURCE_QUALITY.md](SOURCE_QUALITY.md), [AI_ARCHITECTURE.md](AI_ARCHITECTURE.md), [AI_EVALUATION.md](AI_EVALUATION.md), [AMENDMENT_TRACKING.md](AMENDMENT_TRACKING.md) and [PERFORMANCE_BUDGETS.md](PERFORMANCE_BUDGETS.md).
Current metrics: 222 registered sources, 39 active connectors (38 returning data), 491 primary tenders (43 open), 209 archived, 60 planned, 101 awards, 9/9 provinces, 25/25 districts, Colombo share 25%, `closingAt` 30%, dataset `schemaVersion` `1.5.0`, IndexedDB v3, 101 passing tests.

Next: improve `closingAt` coverage beyond 30%, re-verify `uda-gov-lk` once its CMS is fixed, and keep PROMISe on overseas cooldown.
