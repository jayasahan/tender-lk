# Tender LK v1.3.1 — Windows 11 Installation Root-Cause Analysis & Signing Compatibility Report

## 1. Real-World Windows 11 Failure Report (`v1.3.0`)

On a real Windows 11 consumer PC, the `v1.3.0` Windows installer (`TenderLK-Setup.exe`) failed with three cascading errors:

1. **Error 1:** `"Tender LK cannot be closed. Please close it manually and click Retry to continue."`
2. **Error 2:** `"Error opening file for writing: C:\Program Files\Tender LK\Uninstall Tender LK.exe"`
3. **Error 3 (Windows Security / Smart App Control):** `"Part of this app has been blocked. Some features of Tender LK Unified Desktop Application (Windows & macOS) with Native Sri Lanka PROMISe Crawler and Graphical Scheduler may not work because we can't confirm who published [the component]."`

Even after clicking **Ignore**, installation did not complete cleanly. The `v1.3.0` Windows installer is officially **superseded** by `v1.3.1`.

---

## 2. Verified Forensic Root Causes

Auditing `desktop/package.json`, `electron-builder@25.1.8` NSIS templates (`extractAppPackage.nsh`, `allowOnlyOneInstallerInstance.nsh`, `multiUserUi.nsh`, `installer.nsh`), and Microsoft's Smart App Control documentation exposed how all three errors were linked:

### Root Cause A — Unsigned NSIS Plugin DLLs Blocked by Windows 11 Smart App Control (Error 3 → Cascading Error 1)
- `electron-builder`'s NSIS installer unpacks unsigned plugin DLLs into `%TEMP%\ns*.tmp\` at runtime (`Nsis7z.dll`, `StdUtils.dll`, `nsExec.dll`, `UAC.dll`, `WinShell.dll`, `nsDialogs.dll`) and bundled `resources/elevate.exe` (`packElevateHelper` defaulted to `true`).
- On Windows 11 machines where **Smart App Control (SAC)** is in **Enforcement** mode, Windows Code Integrity blocks unknown unsigned DLLs/EXEs (**Event ID 3077**), showing Error 3 (using `desktop/package.json`'s `description` field as the display name).
- When `Nsis7z.dll` is blocked from loading, `Nsis7z::Extract` writes nothing into `$PLUGINSDIR\7z-out`. The next instruction in `electron-builder`'s `extractAppPackage.nsh` (`CopyFiles /SILENT "$PLUGINSDIR\7z-out\*" $OUTDIR`) fails 5 times and **misleadingly displays `$(appCannotBeClosed)`** (`"Tender LK cannot be closed..."`) — even when Tender LK was never running!
- Additionally, `electron-builder@25.1.8`'s legacy `cmd.exe /c tasklist | find.exe` check had known false-positive issues fixed in `electron-builder@26.x`.

### Root Cause B — Assisted Installer Targeting `C:\Program Files\Tender LK` & Allowing Silent Ignore (Error 2)
- In `v1.3.0`, `oneClick: false` without forcing per-user mode in `customInit` / `customInstallMode` still exposed the per-machine / `Program Files` path (`INSTALL_MODE_PER_ALL_USERS_REQUIRED`), and running elevated or having a stale `HKLM` entry directed NSIS to `C:\Program Files\Tender LK`.
- When NSIS tried to write `C:\Program Files\Tender LK\Uninstall Tender LK.exe` without write access or under a Code Integrity / file-lock block, Error 2 occurred. Clicking **Ignore** skipped writing critical files without rolling back, leaving a broken directory.

### Root Cause C — Missing Non-Installer Windows Distributions & Missing Diagnostics
- `v1.3.0` shipped only `TenderLK-Setup.exe` (no Portable EXE and no extract-and-run ZIP free of NSIS plugin DLLs), and provided no installer log (`install.log`) or Code Integrity diagnostic export.

---

## 3. Fixes Implemented in `v1.3.1`

1. **Upgraded to `electron-builder@26.18.0`** with a custom hardened NSIS script ([`desktop/installer.nsh`](../desktop/installer.nsh)):
   - Enforces per-user installation into `%LOCALAPPDATA%\Programs\Tender LK` by default for both interactive and silent installs (`customInit` + `customInstallMode`).
   - Removes unnecessary unsigned `resources/elevate.exe` (`packElevateHelper: false`).
   - Suspends any active `TenderLK-AutoCrawl-*` Windows scheduled tasks during installation and restores them afterward.
   - Performs `$INSTDIR`-scoped graceful shutdown (`CloseMainWindow`) followed by targeted termination ONLY of Tender LK-owned processes inside the installation directory (skipping its own PID; never touching unrelated Electron or system processes), plus bounded file-handle wait.
   - Automatically recovers from incomplete/broken `v1.3.0` installations and detects legacy `Program Files\Tender LK` leftovers without ever deleting `%APPDATA%\Tender LK`.
   - Verifies critical files (`Tender LK.exe`, `resources\app.asar`, `Uninstall Tender LK.exe`) post-install; on any missing/blocked file, rolls back cleanly, writes `%LOCALAPPDATA%\Tender LK\install.log`, shows actionable diagnostics, and exits with code `2` (never claims false success).
2. **Shipped Three Official Windows x64 Distributions:**
   - `TenderLK-Setup-x64.exe` — Hardened per-user NSIS installer with recovery & uninstall.
   - `TenderLK-Windows-x64.zip` — Extract-and-run ZIP (**zero NSIS wrapper, zero `Nsis7z.dll`/`StdUtils.dll`/`nsExec.dll`, zero uninstaller binary**).
   - `TenderLK-Portable-x64.exe` — Single-file portable executable.
3. **Graceful Electron Shutdown & Secret-Free Diagnostics:**
   - [`desktop/main.cjs`](../desktop/main.cjs) cancels active fetch controllers on quit, logs startup/crawler errors safely, inspects `%LOCALAPPDATA%\Tender LK\install.log` and `Get-AuthenticodeSignature`, and exposes **Export Diagnostics** in the UI (strictly excluding API keys, GitHub tokens, saved tenders, notes, profiles, and chats).

---

## 4. Windows 11 Smart App Control & Zero-Cost Code Signing Assessment

Per Microsoft's official Smart App Control guidance:
- https://learn.microsoft.com/en-us/windows/apps/develop/smart-app-control/overview
- https://learn.microsoft.com/en-us/windows/apps/develop/smart-app-control/test-your-app-with-smart-app-control

### Exact Security Reality (No Shortcuts, No Weakening Windows Security)
- In **Smart App Control Enforcement mode**, Windows blocks unknown unsigned PE binaries (`.exe` and `.dll`) unless they are either (a) predicted safe by Microsoft's Intelligent Security Graph (ISG) or (b) Authenticode-signed with a certificate from a Certificate Authority in the **Microsoft Trusted Root Program**.
- **Every** binary loaded during installation and runtime is evaluated: installers, temporary NSIS plugin DLLs (`Nsis7z.dll`, `StdUtils.dll`, `nsExec.dll`), uninstallers, `Tender LK.exe`, and bundled DLLs.
- **Portable and ZIP builds** eliminate NSIS installer plugin DLLs, `Program Files` permission issues, and `Uninstall Tender LK.exe` write locks — **they are NOT guaranteed to bypass Smart App Control enforcement** if `Tender LK.exe` itself is unsigned and unrecognized by ISG.
- **Never** disable Windows Defender, Smart App Control, SmartScreen, or antivirus software, and **never** install self-signed certificates into Windows Trusted Root Certificate Authorities.

### Legitimate Zero-Cost Open-Source Code Signing Option
- **SignPath Foundation** (https://signpath.org/) — officially listed by Microsoft Learn (`Code signing options for Windows app developers`) — provides **free OV-level Authenticode code-signing certificates** from a Microsoft Trusted Root CA for qualifying public open-source repositories via a verifiable GitHub Actions CI signing pipeline ($0/year).
- Because SignPath Foundation requires an explicit application and identity review by the repository owner (`jayasahan`), it cannot be enrolled automatically inside this conversation. Until an OSS signing certificate is enrolled and configured in GitHub Actions, Windows binaries remain honestly labeled **Unsigned (Zero-Cost Build)**.

### Observed Authenticode Signature Audit (`windows-latest`, `Get-AuthenticodeSignature`)

| Packaged PE Binary | Authenticode Status | Signer Certificate |
| :--- | :--- | :--- |
| `d3dcompiler_47.dll` | `Valid` | `CN=Microsoft Corporation, L=Redmond, S=Washington, C=US` |
| `TenderLK-Setup-x64.exe` | `NotSigned` | *(none — zero-cost unsigned build)* |
| `TenderLK-Portable-x64.exe` | `NotSigned` | *(none — zero-cost unsigned build)* |
| `Tender LK.exe` | `NotSigned` | *(upstream Electron 35 Windows binary ships unsigned)* |
| `ffmpeg.dll` | `NotSigned` | *(upstream Electron 35 binary)* |
| `libEGL.dll` | `NotSigned` | *(upstream Electron 35 binary)* |
| `libGLESv2.dll` | `NotSigned` | *(upstream Electron 35 binary)* |
| `vk_swiftshader.dll` | `NotSigned` | *(upstream Electron 35 binary)* |
| `vulkan-1.dll` | `NotSigned` | *(upstream Electron 35 binary)* |
| NSIS plugins (`Nsis7z.dll`, `StdUtils.dll`, `nsExec.dll`, `Uninstall Tender LK.exe`) | `NotSigned` | *(present only in Setup/Portable; **absent** in `TenderLK-Windows-x64.zip`)* |

### How to Inspect Blocked Components on Windows 11
1. Open **Event Viewer** (`eventvwr.msc`).
2. Navigate to:
   `Applications and Services Logs → Microsoft → Windows → CodeIntegrity → Operational`
3. Filter for **Event ID `3077`** (and `3033`) to view the exact file path blocked by Smart App Control.
4. Use **Downloads & Devices → Export Diagnostics** (or **Settings → About & Diagnostics → Export Diagnostics**) to export a secret-free diagnostic JSON file.

---

## 5. CI Testing vs. Real Windows 11 Consumer Device Testing

- **Verified Automatically on GitHub Actions (`windows-latest` / Windows Server):**
  - Fresh per-user install (`TenderLK-Setup-x64.exe /S`), zero-data window-render smoke launch, upgrade while `Tender LK.exe` is running + `TenderLK-AutoCrawl-Slot1` is active, simulated broken `v1.3.0` recovery, clean uninstall (preserving `%APPDATA%\Tender LK` and removing orphaned scheduled tasks), reinstall, `TenderLK-Portable-x64.exe` launch, `TenderLK-Windows-x64.zip` launch, and full `Get-AuthenticodeSignature` audit.
- **Important Honesty Distinction:** GitHub's `windows-latest` runner runs Windows Server (without consumer Windows 11 Smart App Control enforcement). Final confirmation on your physical Windows 11 computer (with Smart App Control state observed) is still required after downloading `v1.3.1`.
