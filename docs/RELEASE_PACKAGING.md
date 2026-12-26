# Multi-Platform Release Packaging & CI/CD (`.github/workflows/release-artifacts.yml`)

Tender LK builds all platform installers reproducibly on **standard free GitHub Actions public repository runners** (`$0/month`) — and runs packaging **only when pushing a release tag (`v*`) or via manual `workflow_dispatch`**, never during routine 3× daily tender syncs.

## Build Matrix

| Job | Runner | Artifact(s) Produced | Automated Verification |
| --- | --- | --- | --- |
| `build-windows` | `windows-latest` | `TenderLK-Setup.exe` (NSIS per-user x64) | Silent install (`/S`), upgrade preserving `%APPDATA%\Tender LK`, silent uninstall |
| `build-macos-and-shortcut` | `macos-latest` | `TenderLK-macOS-arm64.dmg`, `TenderLK-macOS-x64.dmg`, Apple Shortcut | Attempts `shortcuts sign --mode anyone`; falls back honestly to unsigned blueprint if runner lacks Apple ID |
| `build-android` | `ubuntu-latest` | `TenderLK-android.apk` (`lk.tender.app`, `v1.3.0`) | Non-empty APK check + Capacitor asset sync |
| `publish-release` | `ubuntu-latest` | `SHA256SUMS.txt` + GitHub Release | Computes SHA-256 across all artifacts & attaches to release |

## Reproducible Local Builds

```bash
# 1. Build web bundle with relative asset paths
VITE_BASE_PATH='./' npm run build

# 2. Windows single-file installer (run on Windows)
cd desktop && npm install && npm run build:win

# 3. macOS DMGs (run on macOS)
cd desktop && npm install && npm run build:mac-arm64 && npm run build:mac-x64

# 4. Apple Shortcut blueprint (any OS; sign on macOS with `shortcuts sign -m anyone`)
node scripts/build-apple-shortcut.mjs
```
