# Android Native App Setup Guide — Tender LK APK

Tender LK provides a unified **Capacitor Android APK** wrapping the exact same TypeScript/React application so Android users get a **true 1-tap `Crawl PROMISe Now`** experience over their Sri Lankan mobile/Wi-Fi connection with **zero Google Play Store fees** and **zero PC dependency**.

## Permissions & Security Audit (`AndroidManifest.xml`)

- **Requested Permissions:** `android.permission.INTERNET` and `android.permission.ACCESS_NETWORK_STATE` **only**. Zero access to camera, contacts, location, microphone, or external storage.
- **TLS & Cleartext Policy:** `android:usesCleartextTraffic="false"` — enforces standard Android HTTPS certificate validation.
- **Backup Isolation:** `android:allowBackup="false"` — prevents unencrypted ADB backups of local private notes or session credentials.
- **Deep Links:** Supports `tenderlk://crawl` and `tenderlk://open` (never transmits API keys or GitHub tokens in deep-link URLs).

## Installation Steps (Free Direct Sideload via GitHub Releases)

1. On your Android phone, open:
   `https://github.com/jayasahan/tender-lk/releases/latest`
2. Tap **`TenderLK-android.apk`** to download.
3. When prompted by Android, allow installing from your browser (*Settings → Install unknown apps → Allow*).
4. Tap **Install**, then open **Tender LK**.

## Running Your First 1-Tap PROMISe Crawl on Android

1. Ensure your phone is connected to your normal **Sri Lankan mobile data or Wi-Fi** (no VPN).
2. Open **Tender LK** and tap **Crawl PROMISe Now** (from Dashboard, Explore, Source Health, or the mobile bottom **Crawl** tab).
3. Observe live telemetry: pages processed, notices discovered, new/updated/duplicate counts, attachments, warnings, and errors.
4. Newly crawled notices appear **immediately** in your Dashboard, Explore, and Gemini Chat with a `Local Only` badge.
5. Optionally tap **Summarize Crawled Tenders (Gemini BYOK)** or **Sync Public Records to GitHub** (opens a reviewable Pull Request).

## Physical-Device Verification Checklist (User-Assisted in Sri Lanka)

Because remote cloud development occurs outside Sri Lanka without access to your physical Android phone, please verify on your device:
- [ ] APK installs cleanly on Android 10–15 without unknown permission prompts.
- [ ] Tapping **Crawl PROMISe Now** on Sri Lankan Wi-Fi/4G connects to `https://www.promise.lk/` over HTTPS and reports real telemetry (or any live CAPTCHA/portal structure changes cleanly).
- [ ] Tapping **Cancel Crawl** halts an active crawl cleanly.
- [ ] Newly collected records persist after closing and reopening the app (IndexedDB) and appear immediately in Gemini Chat.
