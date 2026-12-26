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
