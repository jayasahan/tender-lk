# Troubleshooting Guide

## 1. PROMISe (`www.promise.lk`) Shows `UNREACHABLE` in Sync Health
- **Cause:** `www.promise.lk` (`124.43.177.184`) drops or times out on TCP 80/443 connections from overseas cloud IP ranges or during weekend/holiday maintenance windows.
- **Impact:** Previously synced PROMISe records are preserved untouched; Treasury LK and World Bank LK feeds continue updating normally.
- **Workaround:** Open **Sync & Sources → Import Local PROMISe Export** to upload saved HTML/CSV/JSON from your Sri Lanka browser, or run `npm run ingest` on a Sri Lankan internet connection.

## 2. GitHub Pages Still Shows Previous Dataset After a Sync
- GitHub Pages builds take ~45–60 seconds after a push to `main`.
- Tap **Check Updates** in the Dashboard header (which cache-busts `public/data/*.json`), or wait for the **"A newer version of Tender LK is ready — Update Now"** PWA banner and click **Update Now**.

## 3. PWA Not Prompting to Install on iOS
- iOS Safari does not fire `beforeinstallprompt`. Use Safari's native **Share → Add to Home Screen** menu over the live HTTPS GitHub Pages URL.

## 4. Private Notes or Profile Missing on a Second Device
- By design, private notes and business profiles live in each device's local **IndexedDB** and are never pushed to the public GitHub repository.
- Use **Settings → Export Private Backup (.json)** on Device A and **Import Private Backup** on Device B.

## 5. Ingestion Script Reports Lock File Error
- If a prior run crashed unexpectedly, `.ingest-lock` auto-expires after 15 minutes or can be removed manually (`rm -f .ingest-lock`).
