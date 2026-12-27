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


## v1.6.0 Update
- **Brand & UX:** Official Folded T identity ([BRAND_GUIDELINES.md](BRAND_GUIDELINES.md)), animated paper-fold cold splash ([SPLASH_SCREEN.md](SPLASH_SCREEN.md)), subtle 4-color Gemini glow ([INTERACTION_DESIGN.md](INTERACTION_DESIGN.md)), and Vessa-inspired fluid shell ([UI_UX_GUIDELINES.md](UI_UX_GUIDELINES.md)).
- **Procurement Intelligence & Productivity:** Multilingual EN/SI/TA deadline extraction with provenance ([DEADLINE_EXTRACTION.md](DEADLINE_EXTRACTION.md)), Extraction Review Queue (`#/review`, [DOCUMENT_REVIEW.md](DOCUMENT_REVIEW.md)), Personal Tender Inbox (`#/inbox`, [TENDER_INBOX.md](TENDER_INBOX.md)), Unified Workspace & Quote Matrix ([TENDER_WORKSPACE.md](TENDER_WORKSPACE.md)), 5-format privacy-first briefs ([SHARING_AND_BRIEFS.md](SHARING_AND_BRIEFS.md)), local explainable personalization ([PERSONALIZATION.md](PERSONALIZATION.md)), and Gemini Concise/Detailed modes with cancellation ([AI_QUALITY.md](AI_QUALITY.md)).
- **Quality & Performance:** 12 lazy-loaded route chunks keeping initial JS at ~182.3 kB gzip (`<= 196 kB` budget), 117 passing automated tests across 23 files, zero additional recurring infrastructure cost ($0).
