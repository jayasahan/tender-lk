# Tender LK — Brand Assets Manifest

All Tender LK brand vectors and raster icons are derived from a single canonical **Folded T** `64 × 64` geometric specification.

## Regenerating All Raster Assets

The asset pipeline uses Python 3 + Pillow (`PIL`) with **4× supersampling** (`LANCZOS` downsampling) directly from the exact Folded T polygon coordinates — zero external native SVG/Cairo dependencies and 100% deterministic output.

```bash
python3 scripts/generate-brand-assets.py
```

---

## 1. Canonical Vector Sources (`brand/svg/`)

| File | ViewBox | Purpose |
| :--- | :--- | :--- |
| `brand/svg/folded-t-mark.svg` | `0 0 64 64` | Full-color primary Folded T mark (transparent background) |
| `brand/svg/folded-t-mark-small.svg` | `0 0 64 64` | Simplified high-contrast 16px/32px favicon badge |
| `brand/svg/folded-t-wordmark.svg` | `0 0 280 64` | Horizontal mark + `"Tender LK"` wordmark |
| `brand/svg/folded-t-lockup.svg` | `0 0 320 136` | Stacked lockup with `"Sri Lanka Procurement Intelligence"` subtitle |
| `brand/svg/folded-t-mono-black.svg` | `0 0 64 64` | Single-ink `#101828` monochrome (Swiss Brutalism, Editorial, print) |
| `brand/svg/folded-t-mono-white.svg` | `0 0 64 64` | Single-ink `#FFFFFF` monochrome for dark surfaces |
| `brand/svg/folded-t-dark.svg` | `0 0 64 64` | Dark-mode full-color mark with lifted contrast planes |
| `brand/svg/folded-t-glass-icon.svg` | `0 0 64 64` | Liquid Glass pearl-frosted app icon squircle |
| `brand/svg/folded-t-transparent.svg` | `0 0 64 64` | Transparent-background primary symbol |

---

## 2. Canonical Multi-Size Raster Archive (`brand/raster/`)

Generated in pairs for sizes **`16, 32, 48, 64, 128, 180, 192, 256, 512, 1024` px**:

- `brand/raster/folded-t-icon-{size}.png` — Liquid Glass pearl-frosted rounded squircle app icon
- `brand/raster/folded-t-transparent-{size}.png` — Transparent-background Folded T symbol

---

## 3. Web, Favicon, PWA & Social Assets (`public/`)

| File | Dimensions / Formats | Usage |
| :--- | :--- | :--- |
| `public/favicon.svg` | Scalable SVG (`64 × 64`) | Primary modern browser tab favicon (copy of `folded-t-mark-small.svg`) |
| `public/favicon.ico` | Multi-size `16, 32, 48` ICO | Legacy browser & Windows bookmark favicon |
| `public/icons/apple-touch-icon.png` | `180 × 180` PNG (full-bleed) | iOS / iPadOS home-screen icon |
| `public/icons/icon-192.png` | `192 × 192` PNG | PWA standard launcher icon |
| `public/icons/icon-512.png` | `512 × 512` PNG | PWA splash screen & high-DPI icon |
| `public/icons/icon-maskable-512.png` | `512 × 512` PNG (`62%` safe zone) | Android adaptive / maskable PWA icon |
| `public/icons/icon-1024.png` | `1024 × 1024` PNG | App store & high-resolution master icon |
| `public/icons/og-preview.png` | `1200 × 630` PNG | Open Graph (`og:image`) & Twitter (`summary_large_image`) share card |
| `public/manifest.webmanifest` | Web App Manifest | References SVG favicon, 192/512/maskable icons, `#EEF3FA` theme & `#F7F9FC` background |

---

## 4. Electron Desktop Icons (`desktop/`)

| File | Dimensions / Formats | Usage |
| :--- | :--- | :--- |
| `desktop/icon.png` | `512 × 512` PNG | macOS `.dmg` & Electron BrowserWindow icon |
| `desktop/icon.ico` | Multi-size `16, 32, 48, 64, 128, 256` ICO | Windows NSIS installer, portable `.exe`, and taskbar icon |

---

## 5. Android Launcher Icons (`android/app/src/main/res/mipmap-*/`)

| Density Folder | `ic_launcher.png` | `ic_launcher_round.png` | `ic_launcher_foreground.png` |
| :--- | :--- | :--- | :--- |
| `mipmap-mdpi` | `48 × 48` | `48 × 48` (circular) | `108 × 108` (adaptive safe-zone) |
| `mipmap-hdpi` | `72 × 72` | `72 × 72` (circular) | `162 × 162` (adaptive safe-zone) |
| `mipmap-xhdpi` | `96 × 96` | `96 × 96` (circular) | `216 × 216` (adaptive safe-zone) |
| `mipmap-xxhdpi` | `144 × 144` | `144 × 144` (circular) | `324 × 324` (adaptive safe-zone) |
| `mipmap-xxxhdpi` | `192 × 192` | `192 × 192` (circular) | `432 × 432` (adaptive safe-zone) |

---

## 6. Inline React Component (`src/components/BrandLogo.tsx`)

Lightweight zero-dependency inline SVG component supporting `variant?: 'mark' | 'wordmark' | 'lockup' | 'mono'`, `size`, `className`, `title`, and `decorative`, with automatic CSS variable adaptation for dark mode (`[data-theme='dark']`) and monochrome design systems (`[data-design-system='swiss-brutalism']`, `[data-design-system='editorial-newspaper']`).
