# Security & Privacy — Tender LK

## Threat Model & Controls

| Threat | Control Implemented |
| --- | --- |
| **Secret / API Key Leakage** | Zero API keys in frontend code or repository; `.gitignore` blocks `.env*`; `scripts/validate-dataset.ts` scans all public JSON datasets for secret patterns before every deploy. |
| **Private User Data Exposure** | Bookmarks, notes, tasks, decisions, business profiles, and local PROMISe imports live exclusively in browser IndexedDB (`tender-lk-private-v1`). Shared `#/share/<id>` URLs and share summaries contain strictly public procurement fields. |
| **SSRF in Ingestion** | `assertSafeOfficialUrl` enforces `https:` only and an explicit official-domain allowlist (`www.promise.lk`, `promise.lk`, `www.treasury.gov.lk`, `treasury.gov.lk`, `search.worldbank.org`, `projects.worldbank.org`). |
| **XSS / Untrusted HTML** | All upstream procurement HTML descriptions are stripped to plain text (`stripHtml`) during ingestion and rendered strictly as React text nodes (no `dangerouslySetInnerHTML`). |
| **Prompt Injection** | External tender descriptions and PDF text excerpts in Gemini prompts are fenced inside `<UNTRUSTED_TENDER_DATA>` tags with explicit grounding and instruction-ignoring directives. |
| **Malicious / Oversized PDFs** | PDF parser validates `%PDF` magic bytes, `application/pdf` content type, 5 MB maximum size, and caps parsed pages to 4 pages. |
| **Unintended External Actions** | Never submits bids, contacts vendors, sends messages automatically, or bypasses CAPTCHAs/authentication walls. |
| **Shared Device Cache Privacy** | Service Worker caches only public app shell assets and public `/data/*.json`. Settings includes a one-click **Clear Local Private Data** action that wipes all IndexedDB stores and `localStorage` preferences. |
