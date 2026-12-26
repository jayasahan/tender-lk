# Windows Installation & Recovery Guide (`v1.3.1`)

Tender LK `v1.3.1` supersedes the defective `v1.3.0` Windows installer and ships **three** zero-cost Windows 10/11 (64-bit) distributions — no Git, Node.js, npm, or PowerShell commands required.

## Choose Your Windows Format

1. **`TenderLK-Setup-x64.exe` (Recommended Per-User Installer)**
   - Installs into `%LOCALAPPDATA%\Programs\Tender LK` (no administrator privileges required).
   - Creates Desktop & Start Menu shortcuts, registers `tenderlk://`, includes graphical Task Scheduler controls, safely recovers incomplete `v1.3.0` installs, verifies critical files with rollback on failure, and writes diagnostics to `%LOCALAPPDATA%\Tender LK\install.log`.
2. **`TenderLK-Windows-x64.zip` (Extract & Run — No NSIS Installer)**
   - Contains **zero** NSIS plugin DLLs (`Nsis7z.dll`, `StdUtils.dll`, `nsExec.dll`) and **no** uninstaller executable.
   - Right-click → **Extract All** into a user folder (e.g. `Documents\TenderLK`) and launch `Tender LK.exe`.
   - Best alternative if an installer fails due to file locks or installer plugin blocks.
3. **`TenderLK-Portable-x64.exe` (Single-File Portable)**
   - Self-contained executable with integrated UI and native Sri Lankan PROMISe crawler. Leaves no `Program Files` or uninstall registry entries.

> **Important Smart App Control Note:** Portable and ZIP formats solve installer-specific failures, not Windows 11 Smart App Control enforcement against unsigned executables. Never disable Windows Defender, Smart App Control, SmartScreen, or antivirus software. See [`WINDOWS_SIGNING_REPORT.md`](./WINDOWS_SIGNING_REPORT.md).

## Recovering From a Failed `v1.3.0` Installation

- You do **not** need to edit the Windows Registry or delete your private data.
- Download and run **`TenderLK-Setup-x64.exe` (`v1.3.1`)** from `#/downloads` or GitHub Releases.
- The `v1.3.1` installer automatically:
  1. Defaults to per-user `%LOCALAPPDATA%\Programs\Tender LK` instead of `C:\Program Files\Tender LK`.
  2. Suspends any active `TenderLK-AutoCrawl-*` scheduled tasks during setup.
  3. Gracefully closes ONLY Tender LK-owned processes running from the installation folder.
  4. Recovers cleanly even if a prior `v1.3.0` uninstaller is missing or broken.
  5. Preserves all saved tenders, private notes, business profiles, chats, crawled records, and appearance preferences in `%APPDATA%\Tender LK`.

## Verifying Checksums & Exporting Diagnostics

- Always verify downloaded files against `SHA256SUMS.txt` published in the GitHub Release.
- To check if Windows 11 Smart App Control blocked a file, open:
  `Event Viewer → Applications and Services Logs → Microsoft → Windows → CodeIntegrity → Operational` and check **Event ID `3077`**.
- Inside Tender LK, use **Downloads & Devices → Export Diagnostics** (or **Settings → About & Diagnostics**) to save a secret-free diagnostic JSON file.
