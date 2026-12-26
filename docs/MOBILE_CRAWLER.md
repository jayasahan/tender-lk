# Mobile PROMISe Crawler Architecture — Tender LK v1.1

## Why Local-Network Mobile Crawling Exists

Phase 1 & v1.1 network verification confirmed that `https://www.promise.lk/` (`124.43.177.184`, Sri Lanka Telecom IP space) drops/times out on TCP ports `80` and `443` from overseas cloud runners (both GitHub Actions and remote cloud VMs). Rather than bypassing geographic controls with proxies or VPNs, **Tender LK v1.1** enables **user-initiated crawling directly from your phone over your normal Sri Lankan mobile or Wi-Fi connection** — with your PC completely switched off.

```mermaid
flowchart TD
  User["User taps 'Crawl PROMISe Now' on Phone (Sri Lanka Network)"] --> Detect["Platform Capability Detector\nsrc/lib/mobileCrawler.ts"]
  Detect -->|"Android Native APK (Best)"| Cap["Method B: CapacitorHttp Native TLS Fetch\nZero browser CORS block"]
  Detect -->|"iPhone / iPad"| IOS["Method C: Apple Shortcut\nGet Contents of URL -> Clipboard -> #/crawl"]
  Detect -->|"Web Browser"| CORS["Method A: Direct CORS Probe\nHonest fetch(mode:'cors') check"]
  CORS -->|"CORS blocked"| Manual["Method D: Sanitized Manual Fallback\nHTML / CSV / JSON Import"]

  Cap --> Core["Shared Universal Parser & Deduplicator\nsrc/lib/crawlerCore.ts"]
  IOS --> Core
  CORS --> Core
  Manual --> Core

  Core --> IDB["Local IndexedDB (Immediate Dashboard & Gemini Access)"]
  IDB -->|"Optional BYOK Gemini"| Enrich["AI-Assisted Summaries & Sinhala/Tamil Translation"]
  IDB -->|"Optional Session-Only Fine-Grained PAT"| Sync["Reviewable GitHub Pull Request -> GitHub Pages"]
```

## Platform Compatibility Matrix

| Platform | Recommended Method | 1-Tap Automated Crawl? | PC Needed? | Additional Cost |
| --- | --- | --- | --- | --- |
| **Android (Tender LK APK)** | Method B — Capacitor Native HTTP | **Yes (1 tap inside app)** | No | **$0.00** (GitHub Releases APK) |
| **Android (Chrome PWA)** | Method A probe → Method B APK / Method D | Via APK or Manual HTML Import | No | **$0.00** |
| **iPhone / iPad (Safari PWA)** | Method C — Apple Shortcut + Clipboard Import | **2 taps** (Launch Shortcut → Import) | No | **$0.00** (No Apple Dev fee) |
| **Windows PC (Optional)** | `scripts/local-crawl.ts` + PowerShell Task Scheduler | **Yes** (Manual + 3× daily LKT) | Optional only | **$0.00** |
| **macOS / Linux Desktop** | `npm run crawl:local` or Method D Manual Import | CLI or Manual HTML Import | Optional only | **$0.00** |

## Strict Compliance Guarantees

- **No Browser CORS Tricks:** Direct PWA mode never uses `mode: 'no-cors'`, hidden iframes, or service worker tricks; it probes honestly with `mode: 'cors'` and surfaces clear diagnostics if PROMISe omits CORS headers.
- **No Geo-Bypass or CAPTCHA Bypass:** Uses only your normal local internet connection and stops cleanly if PROMISe presents a CAPTCHA or login wall.
- **Strict Host Allowlist & TLS:** Every request is restricted to `https://www.promise.lk` / `https://promise.lk` with normal OS TLS certificate validation.
- **Foreground Execution:** Mobile crawls execute cleanly in the foreground with live telemetry and a working Cancel button; background execution when the OS suspends the app is never promised.
