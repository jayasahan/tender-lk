# Newspaper Ingestion & Compliance Policy

Sri Lankan national newspapers (Daily News, Sunday Observer, Dinamina, Silumina, Lankadeepa, Sunday Times, Daily Mirror, Divaina, Thinakaran, Virakesari) carry substantial tender, supplier registration, and auction advertisements, often in Sinhala, Tamil, and English.

## Honest Classification in v1.4.0

All 10 major national newspapers tracked in [`config/sources.json`](../config/sources.json) are explicitly marked **`manual-import-only`** or **`restricted`** (`enabled: false`):

- We do **not** bypass newspaper paywalls, login walls, or anti-bot restrictions.
- We do **not** mirror copyrighted full-page e-papers or editorial articles.
- We do **not** scrape commercial aggregators such as TenderHub.lk.

## Permitted Workflow

Users who have lawful access to a newspaper notice or public e-paper clipping can import it locally via Tender LK's **Manual Import** dialog (sanitized text/HTML/CSV/JSON). Extracted metadata (reference number, procuring entity, closing date, original link) stays local in IndexedDB unless the user explicitly chooses to share a public notice summary.

Whenever possible, Tender LK prefers retrieving the **original primary notice** directly from the procuring ministry, provincial council, university, or state enterprise website.
