# Changelog

## v1.0.0 — 2026-12-26
- Initial production release of **Tender LK** on zero-cost GitHub Free + GitHub Pages + IndexedDB + Antigravity Cloud Automations architecture.
- Implemented deterministic multi-source Sri Lankan procurement ingestion (`promise-lk`, `treasury-lk` with PDF parsing, `worldbank-lk` REST API), deduplication, SHA-256 content hashing, amendment diffing, and `Asia/Colombo` digest builder.
- Indexed initial 222 real official Sri Lankan procurement notices with Antigravity Gemini summaries on top active tenders.
- Built Apple-HIG responsive installable PWA with light/dark modes, Cards/Table layouts, multi-facet filtering, Tender Detail + public-only `#/share/:id` views, IndexedDB private workspace, multi-profile decision support, Comparison Matrix, `.ics` Deadline Calendar, Gemini AI Pro prompt-fenced handoff, local PROMISe importer, and Service Worker offline support.
- Configured GitHub Pages CI/CD (`.github/workflows/deploy-pages.yml`) and 3× daily `Asia/Colombo` persistent Antigravity Cloud Automations (`08:00`, `12:00`, `18:00 LKT`).
- Verified with strict TypeScript, ESLint, 15 automated Vitest tests, dataset security validation, and end-to-end desktop/mobile browser QA.
