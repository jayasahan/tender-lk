# iPhone & iPad Setup Guide — Tender LK (iOS Safari + Apple Shortcuts)

Apple iOS does not permit free sideloaded native apps without a paid Apple Developer subscription (\$99/year). To preserve Tender LK's **\$0.00/month** guarantee, iPhone and iPad users use the **Installable Safari PWA** paired with a free **Apple Shortcut** that uses iOS's native `Get Contents of URL` action (which runs over your Sri Lankan mobile/Wi-Fi network with no browser CORS restriction).

## Step 1: Install Tender LK as an iOS App (PWA)

1. Open `https://jayasahan.github.io/tender-lk/` in **Safari**.
2. Tap the **Share** icon → **Add to Home Screen** → **Add**.

## Step 2: One-Time Free Apple Shortcut Setup (2 Minutes)

1. Open the built-in **Apple Shortcuts** app on your iPhone/iPad.
2. Tap **`+`** to create a new Shortcut and rename it **exact match**:
   `Tender LK Crawl PROMISe`
3. Add these 4 built-in actions in order:
   1. **URL**: `https://www.promise.lk/`
   2. **Get Contents of URL** (Method: `GET`)
   3. **Copy to Clipboard** (Input: *Contents of URL*)
   4. **Open URLs**: `https://jayasahan.github.io/tender-lk/#/crawl?import=clipboard`
4. Tap **Done**.

*(Optional)* You can duplicate actions 1–2 for `https://promise.lk/?p=public_cont&a=view_proc_awarded_public` and use **Combine Text** before **Copy to Clipboard** to capture both pages in one run.

## Step 3: Crawling PROMISe from Your iPhone

1. Open **Tender LK** → tap **Crawl** tab (or **Crawl PROMISe Now**).
2. Tap **Launch Shortcut** (invokes `shortcuts://run-shortcut?name=Tender%20LK%20Crawl%20PROMISe`).
3. Apple Shortcuts fetches `promise.lk` using your Sri Lankan mobile/Wi-Fi network and returns you directly to Tender LK.
4. Tap **Import from Clipboard** (iOS requires a single user tap to authorize clipboard paste).
5. Tender LK sanitizes the HTML (never executing scripts), extracts all public notices, saves them to IndexedDB, and makes them immediately searchable and ready for Gemini Chat.

## Honest iOS Limitations

- iOS does not allow unattended background crawling from a Safari PWA or Apple Shortcut without user interaction or a paid native app.
- Clipboard import requires 1 user tap due to iOS privacy permissions.
- All private data stays in Safari/PWA IndexedDB; export a JSON backup periodically in **Settings** if you clear Safari website data.
