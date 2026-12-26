# Windows One-Click Installer Guide (`TenderLK-Setup.exe`)

Tender LK v1.3 replaces the multi-script PowerShell setup with a single graphical installer: **`TenderLK-Setup.exe`**.

## End-User Installation (No Technical Steps)

1. Open **Downloads & Devices** in Tender LK (or go to GitHub Releases `v1.3.0`) and download **`TenderLK-Setup.exe`**.
2. *(Optional integrity check)* Compare its SHA-256 hash against **`SHA256SUMS.txt`** from the same release.
3. Double-click **`TenderLK-Setup.exe`**.
   - Installs per-user into `%LOCALAPPDATA%\Programs\Tender LK` (**no administrator privileges required**).
   - Creates a **Desktop shortcut** and **Start Menu entry**.
   - Requires **no Git, no Node.js, no npm, and no PowerShell commands**.
4. Open **Tender LK** and click **Crawl PROMISe Now** on your Sri Lankan internet connection.

## Optional Automatic Desktop Scheduling

Inside the Windows app (**Crawl PROMISe → Optional Automatic Desktop Crawling**):
- Toggle **Enable Automatic Crawling** ON to automatically register per-user Windows Task Scheduler jobs (`LeastPrivilege`) for **08:00, 12:00, and 18:00 Asia/Colombo** (customizable times).
- Toggle **Run at Login & Catch Up on Missed Crawls** to collect missed tenders automatically when your computer turns on (`StartWhenAvailable`).
- *Note:* Scheduled Windows crawling runs only while your computer is powered on. Cloud ingestion for Treasury & World Bank continues 3× daily independently even when your PC is switched off.

## Upgrades, Uninstall & Signing Disclosure

- **Safe Upgrades:** Installing a newer `TenderLK-Setup.exe` preserves all saved tenders, notes, profiles, and settings stored in `%APPDATA%\Tender LK`.
- **Clean Uninstall:** Remove via **Windows Settings → Apps → Tender LK → Uninstall**.
- **Unsigned Software Disclosure:** Because Tender LK maintains $0 recurring costs without a paid Windows code-signing certificate, Windows may display an unrecognized-publisher prompt on newly published releases. Never disable SmartScreen or antivirus software; verify the download against `SHA256SUMS.txt` or inspect the reproducible GitHub Actions build log in `jayasahan/tender-lk`.

## Developer Note
Source code for the Electron wrapper lives in [`desktop/`](../desktop/) and is built automatically on `windows-latest` by [`.github/workflows/release-artifacts.yml`](../.github/workflows/release-artifacts.yml), including automated silent install, upgrade, and uninstall verification. Legacy CLI scripts remain archived under `scripts/windows/` for advanced users.
