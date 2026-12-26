# System Architecture — Tender LK

Tender LK uses a strictly **zero-cost, zero-billing, static-first architecture** powered by GitHub Free, GitHub Pages, client-side IndexedDB, and persistent Antigravity Cloud Automations.

```mermaid
flowchart LR
  subgraph Sources["Official Public Procurement Sources"]
    P["PROMISe e-GP\n(promise.lk)"]
    T["Ministry of Finance\n(treasury.gov.lk + PDFs)"]
    W["World Bank LK API\n(search.worldbank.org)"]
  end

  subgraph Automation["Antigravity Cloud Automations (3x Daily LKT)"]
    I["scripts/ingest.ts\nDeterministic Normalization & PDF Parse"]
    G["Antigravity Agent\nGemini Summaries for New/Changed Only"]
    V["scripts/validate-dataset.ts\nSchema & Secret Guard"]
  end

  subgraph GitHub["GitHub Free (Public Repo: jayasahan/tender-lk)"]
    Repo["public/data/*.json\ntenders, sync-status, digests, amendments"]
    Actions["GitHub Actions\ndeploy-pages.yml"]
    Pages["GitHub Pages (HTTPS)\njayasahan.github.io/tender-lk"]
  end

  subgraph Client["User Device (iOS / Android / macOS / Windows PWA)"]
    SW["Service Worker (sw.js)\nOffline Shell & JSON Cache"]
    UI["React 19 + TypeScript PWA\nApple HIG Design System"]
    IDB["Private IndexedDB\nBookmarks, Notes, Profiles, Local Imports"]
    AIPro["Gemini AI Pro Web\nPrompt-Fenced Handoff"]
  end

  P --> I
  T --> I
  W --> I
  I --> G --> V --> Repo --> Actions --> Pages
  Pages --> SW --> UI
  UI <--> IDB
  UI -->|"One-click fenced prompt"| AIPro
```

## Architectural Decisions

| Layer | Technology | Rationale |
| --- | --- | --- |
| Frontend PWA | React 19, TypeScript (strict), Vite 6, Vanilla CSS | Fast 99.7 kB gzipped bundle, complete design control, zero heavy UI bloat |
| Routing | HashRouter (`#/tender/:id`, `#/share/:id`) | Native deep-link and reload support on GitHub Pages without server rewrites |
| Public Dataset | Static JSON under `public/data/*.json` | Zero database hosting cost, immutable Git history, instant CDN caching via GitHub Pages |
| Private State | Browser IndexedDB (`tender-lk-private-v1`) | Zero server auth cost, zero risk of leaking private business profiles/notes to public GitHub |
| Ingestion | TypeScript (`tsx`), `cheerio`, `pdf-parse` | Deterministic, testable, runs in ~30s inside remote automation sandboxes |
| Scheduled Runs | Antigravity Cloud Automations (`Asia/Colombo`) | Runs remotely at 08:00, 12:00, 18:00 LKT even when the user's PC is powered off |
| AI Summaries | Antigravity Agent + Grounded Deterministic Fallback | Minimizes quota by only summarizing new/changed content hashes |
| Interactive AI | Gemini AI Pro Prompt Handoff | Zero API keys in frontend code; leverages user's existing Google AI Pro subscription |
