# PROMISe Crawler Diagnostics & Platform Recovery Guide (v1.2)

Tender LK v1.2 replaces the v1.1 raw error banner (`Crawl Telemetry — ERROR / direct-pwa-cors` with six zero-value KPI cards) with an honest, compact 13-state diagnostic engine.

## Why Generic Browser `Failed to fetch` Is Ambiguous

When a standard web browser calls `fetch('https://www.promise.lk/', { mode: 'cors' })` and throws `TypeError: Failed to fetch`, the browser intentionally hides the underlying network reason from JavaScript. That single exception can mean:
1. `www.promise.lk` does not send `Access-Control-Allow-Origin` headers (CORS block),
2. DNS or overseas routing timed out (e.g., running outside Sri Lanka),
3. TLS handshake failure, or
4. Temporary portal downtime.

Tender LK v1.2 **never claims CORS is the sole proven cause**. Instead it:
- Caches browser compatibility check results in `localStorage['tender-lk-browser-crawl-compat-v1']` so it stops hammering doomed browser fetches.
- Offers a one-click **Check promise.lk Connectivity** link to open the official portal directly in your browser.
- Immediately presents the best supported zero-cost crawling method for your detected device.

## The 13 Crawler States

| State | Meaning |
| --- | --- |
| `ready` | Collector idle and ready for a user-initiated run |
| `checking-compatibility` | Testing whether the current browser permits CORS reads from `promise.lk` |
| `connecting` | Initiating HTTPS request to official allowlisted PROMISe URLs |
| `fetching-pages` | Retrieving public pagination pages at conservative request rates |
| `parsing` | Extracting tender rows using the shared universal parser (`src/lib/crawlerCore.ts`) |
| `processing-attachments` | Indexing official document/PDF links |
| `validating` | Running schema validation, content hashing, and deduplication |
| `completed` | Crawl succeeded and merged discovered notices locally |
| `partial-success` | Partial retrieval or HTTP 200 with zero matched HTML tender tables (`parser-mismatch`) |
| `unsupported-method` | Browser cross-origin fetch cannot read `promise.lk`; switch to native Android APK, Apple Shortcut, Windows Crawler, or Manual Import |
| `connection-failure` | Native network/timeout/TLS failure reaching `promise.lk` |
| `source-unavailable` | Portal returned HTTP error statuses or an anti-bot/CAPTCHA gate (respected, never bypassed) |
| `cancelled` | User cancelled the foreground crawl |

## Compact Telemetry Behavior

- If **0 pages** and **0 notices** were collected, Tender LK hides the numeric stat strip and prioritizes the plain-English explanation, **Recommended Next Action**, and expandable **Technical Diagnostics & Compatibility Details** drawer.
- Numeric stats (`Pages`, `Discovered`, `New`, `Updated`, `Duplicates`, `Attachments`) appear only once meaningful progress (`pagesProcessed > 0 || noticesDiscovered > 0`) occurs.

## Platform Detection & Recovery Matrix

| Runtime | Detected Platform | Primary Method | Notes |
| --- | --- | --- | --- |
| Installed Tender LK Android APK | `capacitor-android` | `android-native-capacitor` (`CapacitorHttp`) | Strictly prioritized over browser fetch; standard TLS validation; never falls back to `direct-pwa-cors` |
| Android Chrome / Edge PWA | `android-browser` | Download Android APK + `tenderlk://crawl` | Recommended 1-tap Sri Lankan mobile experience |
| iPhone / iPad Safari PWA | `ios-browser` | Apple Shortcut (`Get Contents of URL`) + Clipboard Import | Zero Apple Developer cost; requires physical-device verification in Sri Lanka |
| Windows Desktop Browser | `windows-desktop` | Optional Windows Local Crawler (`scripts/windows/`) or Manual Import | Task Scheduler at 08:00, 12:00, 18:00 LKT + startup catch-up |
| macOS / Linux Browser | `macos-desktop` / `other-desktop` | Sanitized Manual HTML/CSV/JSON Import | Strips all `<script>` tags and event handlers before parsing |
