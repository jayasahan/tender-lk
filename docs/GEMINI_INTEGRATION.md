# Gemini Integration & Zero-Cost Security Architecture

## Investigation: Can Embedded Chat Run Securely at $0 on GitHub Pages?

We evaluated whether a live embedded Gemini chat widget could run securely inside a static GitHub Pages PWA at zero recurring cost without a Google Cloud project or billing account:

1. **Client-Side API Key (Rejected — Insecure):** Embedding a Gemini API key inside frontend JavaScript or a public GitHub repository exposes the credential to anyone on the internet, violating security requirements and risking immediate key revocation or quota theft.
2. **Serverless Proxy Backend (Excluded by Constraints):** Hosting a secure backend proxy requires provisioning external cloud infrastructure (Cloud Run, Cloud Functions, Workers, etc.), which conflicts with the strict constraint of zero Google Cloud projects and zero third-party backend dependencies.
3. **Google AI Pro Subscription Scope:** A consumer Google AI Pro subscription includes Gemini web app access and Antigravity Remote Agents / Cloud Automations, but does not provide an unauthenticated browser-safe developer API endpoint.

## Implemented Dual-Mode Zero-Cost Solution

### 1. Automated Remote AI Summaries (Included in Google AI Pro via Antigravity)
- During scheduled 08:00 / 12:00 / 18:00 `Asia/Colombo` runs, the Antigravity remote agent itself reviews newly discovered or modified tenders (`pendingAiEnrichmentIds`) and authors strictly source-grounded executive summaries, commercial takeaways, risk flags, checklists, and clarification questions merged via `scripts/apply-ai-summaries.ts`.
- All summaries are cached by `sourceContentHash` in `public/data/ai-summaries.json` so AI work is never repeated for unchanged tenders.

### 2. Interactive "Ask Gemini" Handoff (`src/lib/geminiHandoff.ts` & `GeminiModal.tsx`)
- Supports 6 specialized procurement modes: **Bid / No-Bid Analysis**, **Eligibility Check**, **Document Checklist**, **Clarification Email**, **Delegation Brief**, and **Multi-Tender Side-by-Side Comparison**.
- Packages verified tender metadata, official PDF excerpts, authoritative source URLs, and your active local Business Profile into a clean prompt.
- **Prompt Injection Defense:** External tender text and PDF excerpts are strictly wrapped inside `<UNTRUSTED_TENDER_DATA>...</UNTRUSTED_TENDER_DATA>` delimiters with explicit grounding instructions forbidding fabrication of contract values, eligibility criteria, or win probabilities.
- Copies the prompt to clipboard and opens `https://gemini.google.com/app` in one click for instant interactive follow-up inside your existing Google AI Pro account at **$0 additional cost**.


## v1.5.0 update
See [GEOGRAPHIC_INTELLIGENCE.md](GEOGRAPHIC_INTELLIGENCE.md), [SOURCE_QUALITY.md](SOURCE_QUALITY.md), [AI_ARCHITECTURE.md](AI_ARCHITECTURE.md), [AI_EVALUATION.md](AI_EVALUATION.md), [AMENDMENT_TRACKING.md](AMENDMENT_TRACKING.md) and [PERFORMANCE_BUDGETS.md](PERFORMANCE_BUDGETS.md).
Current metrics: 222 registered sources, 39 active connectors (38 returning data), 491 primary tenders (43 open), 209 archived, 60 planned, 101 awards, 9/9 provinces, 25/25 districts, Colombo share 25%, `closingAt` 30%, dataset `schemaVersion` `1.5.0`, IndexedDB v3, 101 passing tests.


## v1.6.0 Update
- **Brand & UX:** Official Folded T identity ([BRAND_GUIDELINES.md](BRAND_GUIDELINES.md)), animated paper-fold cold splash ([SPLASH_SCREEN.md](SPLASH_SCREEN.md)), subtle 4-color Gemini glow ([INTERACTION_DESIGN.md](INTERACTION_DESIGN.md)), and Vessa-inspired fluid shell ([UI_UX_GUIDELINES.md](UI_UX_GUIDELINES.md)).
- **Procurement Intelligence & Productivity:** Multilingual EN/SI/TA deadline extraction with provenance ([DEADLINE_EXTRACTION.md](DEADLINE_EXTRACTION.md)), Extraction Review Queue (`#/review`, [DOCUMENT_REVIEW.md](DOCUMENT_REVIEW.md)), Personal Tender Inbox (`#/inbox`, [TENDER_INBOX.md](TENDER_INBOX.md)), Unified Workspace & Quote Matrix ([TENDER_WORKSPACE.md](TENDER_WORKSPACE.md)), 5-format privacy-first briefs ([SHARING_AND_BRIEFS.md](SHARING_AND_BRIEFS.md)), local explainable personalization ([PERSONALIZATION.md](PERSONALIZATION.md)), and Gemini Concise/Detailed modes with cancellation ([AI_QUALITY.md](AI_QUALITY.md)).
- **Quality & Performance:** 12 lazy-loaded route chunks keeping initial JS at ~182.3 kB gzip (`<= 196 kB` budget), 117 passing automated tests across 23 files, zero additional recurring infrastructure cost ($0).
