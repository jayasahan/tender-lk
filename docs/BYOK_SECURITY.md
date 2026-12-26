# Google AI Studio BYOK Security & Privacy Guide

Tender LK v1.1 supports **Bring Your Own Key (BYOK)** using the official Google Gemini Developer API (`https://generativelanguage.googleapis.com/v1beta`) alongside the zero-key **Gemini AI Pro Web Handoff**.

## Creating Your Free Google AI Studio API Key

1. Visit: https://aistudio.google.com/apikey
2. Sign in with your Google Account and click **Create API key** on a **Free Tier** project (no Google Cloud billing account or credit card required for Free Tier models).
3. In Tender LK, open **AI & API Key** (`#/ai-settings`), paste your key, and click **Test Connection** and **Discover Live Models**.

> **Important:** A consumer **Google AI Pro** subscription is separate from Google AI Studio Developer API quotas and does not automatically grant paid Developer API credits. Never link a billing account unless you explicitly intend to pay for Tier 1+ usage.

## Verified Free-Tier Models (December 2026)

| Model ID | Tier | Best Use in Tender LK |
| --- | --- | --- |
| `gemini-helium` | Free Tier eligible (no card) | Default for grounded chat, Bid/No-Bid analysis, multi-tender comparison |
| `gemini-3.5-flash-lite` | Free Tier eligible (highest throughput) | Post-crawl summaries, Sinhala/Tamil translation, GitHub Actions optional summaries |
| `gemini-3.8-flash` | Free Tier eligible | Balanced procurement Q&A and document checklists |
| `gemini-3.6-flash` | Free Tier eligible | Stable fallback if newer Flash models experience temporary 429 rate limits |

## Credential Security Controls

- **Header-Only Transport:** Keys are sent strictly in the `x-goog-api-key` HTTP header (never in URL query parameters, browser history, or server referrer logs).
- **Session-Only Default:** Browser storage defaults to `sessionStorage` and clears automatically when the tab closes. Persistent storage (`localStorage`) requires explicit opt-in consent.
- **Native Android Isolation:** Inside the Tender LK Android APK, `allowBackup="false"` protects app storage from unencrypted ADB backup extraction.
- **Zero Leakage Guarantees:** API keys are excluded from GitHub repositories, JS bundles, public datasets, Service Worker caches, shared URLs, and workspace JSON backups.
- **Strict Content Security Policy (CSP):** `index.html` restricts `connect-src` exclusively to `'self'`, `https://generativelanguage.googleapis.com`, `https://api.github.com`, `https://www.promise.lk`, and `https://promise.lk`.
- **Honest Browser Disclosure:** Because a static PWA executes in the browser, browser-side API keys do not offer the same secrecy as server-side secrets (e.g., compromised browser extensions could read page memory). Use session-only mode on shared devices, use a free-tier-only project (no billing attached), or use the zero-key **Gemini AI Pro Web Handoff**.

## Data-Handling & Privacy Consent

- Under Google AI Studio's **Free Tier** Terms of Service, prompts and responses sent via a Free Tier API key may be used by Google to improve products.
- Tender LK requires **explicit opt-in checkboxes** in **AI Settings** or **Gemini Chat** before sending your local Business Profile or private tender notes.
- External procurement text and PDF excerpts are fenced inside `<UNTRUSTED_TENDER_DATA>` tags to defend against prompt injection.

## Optional GitHub Actions Repository Secret (`GEMINI_API_KEY`)

To enable automated free-tier Gemini summaries for new cloud-ingested tenders without reusing your phone/browser key:
1. Create a **separate** free-tier key at https://aistudio.google.com/apikey.
2. Open `https://github.com/jayasahan/tender-lk/settings/secrets/actions` → **New repository secret**.
3. Name: `GEMINI_API_KEY`, Value: your separate free-tier key.
4. `scheduled-sync.yml` automatically enforces `GEMINI_MODEL=gemini-3.5-flash-lite` and `GEMINI_MAX_TENDERS_PER_RUN=8`, caches by `contentHash`, and halts AI enrichment gracefully on any `429`/quota error while preserving deterministic data ingestion.


## v1.5.0 update
See [GEOGRAPHIC_INTELLIGENCE.md](GEOGRAPHIC_INTELLIGENCE.md), [SOURCE_QUALITY.md](SOURCE_QUALITY.md), [AI_ARCHITECTURE.md](AI_ARCHITECTURE.md), [AI_EVALUATION.md](AI_EVALUATION.md), [AMENDMENT_TRACKING.md](AMENDMENT_TRACKING.md) and [PERFORMANCE_BUDGETS.md](PERFORMANCE_BUDGETS.md).
Current metrics: 222 registered sources, 39 active connectors (38 returning data), 491 primary tenders (43 open), 209 archived, 60 planned, 101 awards, 9/9 provinces, 25/25 districts, Colombo share 25%, `closingAt` 30%, dataset `schemaVersion` `1.5.0`, IndexedDB v3, 101 passing tests.

All 4 private AI data-consent toggles (profile, notes, bid economics, logistics) default to `false`. Under the Gemini API terms effective March 23, 2026, unpaid AI Studio requests may be used to improve models and may be reviewed by humans.
