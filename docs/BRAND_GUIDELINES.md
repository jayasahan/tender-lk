# Tender LK — Brand Guidelines ("The Folded T")

Version: `1.6.0`  
Primary Symbol: **The Folded T**

---

## 1. Concept & Geometry

**The Folded T** is an original geometric capital letter **T** constructed from a single folded sheet of paper — uniting Sri Lankan public procurement documentation ("the tender sheet") with structural clarity and precision.

All canonical marks are engineered on a **`64 × 64` unit viewBox** with integer coordinates and consistent upper-right directional lighting:

| Facet | Coordinates (`64 × 64` viewBox) | Light Role |
| :--- | :--- | :--- |
| Top horizontal bar (main plane) | `(9, 10) → (42, 10) → (42, 23) → (9, 23)` | Mid-lit Sapphire plane |
| Top-right origami folded flap | `(42, 10) → (55, 23) → (42, 23)` | Highlighted 45° folded corner |
| Flap cast shadow crease | `(42, 10) → (42, 23) → (38, 23)` | Crisp vertical fold shadow |
| Center-bar fold crease | `(25, 23) → (39, 23) → (39, 27) → (25, 30)` | Angled underside fold shadow |
| Vertical stem (primary plane) | `(25, 23) → (34, 23) → (34, 56) → (25, 56)` | Deep Midnight Blue anchor |
| Vertical stem (lit planar face) | `(34, 23) → (39, 23) → (39, 56) → (34, 56)` | Side-lit Sapphire bevel |

No gradients are required for the primary mark — depth is achieved strictly through planar color contrast so the symbol scales identically across vector, raster, print, and monochrome contexts.

---

## 2. Clear Space & Minimum Sizes

- **Clear Space (`X`):** Define `X` as the vertical thickness of the top horizontal bar (`13` units on the `64 × 64` grid, or ~20% of total mark height). Maintain at least **`0.5X`** clear space on all four sides of the mark and **`1X`** around horizontal wordmarks and stacked lockups.
- **Minimum Size — Primary Mark (`folded-t-mark.svg`):** `24 × 24 px` digital / `8 mm` print.
- **Small / Favicon Size (`16 × 16 px` – `32 × 32 px`):** Always use the simplified high-contrast favicon geometry (`folded-t-mark-small.svg` / `public/favicon.svg`), which thickens the stem (`16` units) and encloses the mark in a Pearl White `#F7F9FC` squircle so it remains crisp on both light and dark browser tabs.
- **Minimum Size — Horizontal Wordmark (`folded-t-wordmark.svg`):** `120 px` wide (`28 px` tall).
- **Minimum Size — Stacked Lockup (`folded-t-lockup.svg`):** `160 px` wide (`68 px` tall).

---

## 3. Color Palette

| Token | Name | Hex | RGB | Usage |
| :--- | :--- | :--- | :--- | :--- |
| Primary | **Midnight Blue** | `#102A56` | `16, 42, 86` | Vertical stem primary plane, wordmark `"Tender"` |
| Crease | **Deep Crease** | `#0B1E3D` | `11, 30, 61` | Center-bar fold crease & flap cast shadow |
| Secondary | **Sapphire Blue** | `#3478F6` | `52, 120, 246` | Top bar plane, lit stem face, wordmark `"LK"` |
| Highlight | **Light Blue Highlight** | `#87B9FF` | `135, 185, 255` | Top-right 45° origami folded flap |
| Surface | **Pearl White** | `#F7F9FC` | `247, 249, 252` | Liquid Glass icon canvas, PWA `background_color` |
| Neutral | **Dark Neutral** | `#101828` | `16, 24, 40` | Monochrome black ink (`folded-t-mono-black.svg`), print |

---

## 4. Typography

- **Display / Wordmark:** `Inter`, `Helvetica Neue`, `-apple-system`, `BlinkMacSystemFont`, `Segoe UI`, `Arial`, sans-serif — **ExtraBold (`800`)**, tracking `-0.03em`.
  - `"Tender"` is set in **Midnight Blue (`#102A56`)**; `"LK"` is set in **Sapphire Blue (`#3478F6`)**.
- **Subtitle (Lockup):** `SRI LANKA PROCUREMENT INTELLIGENCE` — **SemiBold (`600`)**, uppercase, tracking `+0.13em`, Slate `#475467`.
- **Editorial Theme Pairing:** `Newsreader` (serif) is paired with the monochrome ink mark in the Editorial Newspaper design system.

---

## 5. Surface, Theme & Design System Rules

### Monochrome (`folded-t-mono-black.svg` / `folded-t-mono-white.svg`)
- Uses **negative-space geometric fold cuts** (`2.5` units) between the top bar, top-right folded flap, and vertical stem so the origami fold remains 100% legible in single-ink print, rubber stamps, and monochrome UI themes.
- Automatically activated inside `BrandLogo` for:
  - `[data-design-system='swiss-brutalism']`
  - `[data-design-system='editorial-newspaper']`
  - `variant="mono"` (renders in `currentColor`)

### Dark Appearance (`folded-t-dark.svg` & `[data-theme='dark']`)
- On dark surfaces (`#080C14` – `#101828`), the primary stem lifts from `#102A56` to `#2563EB`, the lit stem face lifts to `#87B9FF`, and the folded flap lifts to `#DCEBFF` while preserving `#0B1E3D` fold creases.

### Liquid Glass App Icon (`folded-t-glass-icon.svg`)
- Pearl-frosted squircle (`#FFFFFF` → `#F7F9FC` → `#E4EEFA`) with a crisp `#C8D9F0` rim, soft top specular sheen, and subtle Midnight Blue elevation shadow beneath the centered Folded T mark.
- **Apple Touch Icon (`180 × 180`):** Always full-bleed opaque Pearl White gradient (no transparent corners, as iOS applies its own mask).
- **Android Maskable Icon (`512 × 512`):** Full-bleed Pearl White gradient with the Folded T scaled to the inner `62%` safe zone so circular, squircle, and teardrop launcher masks never clip the geometry.

---

## 6. Do's & Don'ts

| Do | Don't |
| :--- | :--- |
| Use canonical SVGs from `brand/svg/` or `<BrandLogo />` in React UI. | Don't stretch, skew, rotate, or alter the 45° corner fold angle. |
| Use `folded-t-mark-small.svg` for 16px–32px browser favicons. | Don't place the full-color light-mode mark directly on dark navy backgrounds without switching to `folded-t-dark.svg` or `folded-t-mono-white.svg`. |
| Preserve at least `0.5X` clear space around the symbol. | Don't add drop shadows, outlines, or neon glows to the flat monochrome mark. |
| Regenerate all raster assets via `python3 scripts/generate-brand-assets.py`. | Don't hand-edit individual PNG/ICO outputs out of sync with the canonical geometry. |
