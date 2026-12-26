# macOS Installation & Crawler Guide (Apple Silicon & Intel)

Tender LK v1.3 provides two zero-cost ways to collect Sri Lankan PROMISe notices directly from your MacBook:

## Option 1 — Tender LK macOS Desktop App (`.dmg`)

Download from **Downloads & Devices** (`#/downloads`) or GitHub Releases:
- **Apple Silicon (M1/M2/M3/M4):** `TenderLK-macOS-arm64.dmg`
- **Intel Mac:** `TenderLK-macOS-x64.dmg`

### Features Included
- Full Tender LK interface (Enhanced Liquid Glass Light default + all 6 themes).
- Native macOS HTTPS PROMISe crawling (zero browser CORS limits, standard TLS validation).
- macOS Keychain secret encryption (`safeStorage`) for optional Gemini API keys & GitHub tokens.
- Optional user-level LaunchAgent scheduling (`~/Library/LaunchAgents/lk.tender.crawler.plist`) — **registered only after you explicitly toggle Enable Automatic Crawling ON** inside the app.
- Zero Homebrew, Git, Node.js, or Terminal commands required for normal use.

### Zero-Cost Signing & Notarization Disclosure
- Apple requires a paid **$99/year Apple Developer Program** membership to sign and notarize `.dmg` apps for Gatekeeper. Under Tender LK's strict **$0 recurring cost** requirement, the macOS `.dmg` releases are **unsigned open-source artifacts**.
- **Do not disable macOS Gatekeeper or weaken macOS security.** Verify checksums in `SHA256SUMS.txt`, or choose **Option 2 (Apple Shortcut + Safari PWA)** below if you prefer running exclusively Apple-trusted tools with zero unsigned apps.

## Option 2 — Zero-Install Apple Shortcut + PWA (Recommended for Strict Security)
1. Open `https://jayasahan.github.io/tender-lk/` in Safari or Chrome on your Mac.
2. Install the **`Tender LK — Crawl PROMISe`** Apple Shortcut (see [`docs/APPLE_SHORTCUT.md`](APPLE_SHORTCUT.md)).
3. Click **Crawl PROMISe Now** to run the Shortcut over your Mac's Sri Lankan Wi-Fi and import the results into Tender LK with zero unsigned binaries.
