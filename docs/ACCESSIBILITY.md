# Accessibility Conformance & Audit (WCAG 2.2 AA — v1.2)

Tender LK v1.2 is designed and tested against **WCAG 2.2 Level AA** across all six selectable design systems in both light and dark modes.

## 1. Keyboard Navigation & Landmarks

- **Skip Navigation:** Pressing `Tab` on load reveals a high-contrast **Skip to content** link targeting `#main-content`.
- **Global Search Shortcut:** Pressing `/` anywhere outside form fields focuses the topbar procurement search input immediately.
- **Semantic Landmarks:** Uses `<aside aria-label="Primary navigation">`, `<header>`, `<main id="main-content">`, and `<nav aria-label="Mobile navigation">` with `aria-current="page"` on active items.
- **Visible Focus Rings:** Every interactive control (`button`, `a`, `input`, `select`, `textarea`, `summary`) renders a `2.5px solid var(--brand)` outline with `2px` offset on `:focus-visible`.

## 2. Color Contrast & High Contrast Mode

- All 6 themes enforce WCAG AA body text (`>= 4.5:1`) and large display text (`>= 3:1`) contrast ratios in both Light and Dark modes.
- Semantic status badges (`Active`, `Closing Soon`, `Amended`, `Unsupported`, `Connection Failure`) combine distinct text labels and icons with status colors — never relying on color alone.
- **High Contrast Mode** (`data-high-contrast="true"`) overrides surfaces to `#FFFFFF`/`#000000` with `#000000`/`#FFFFFF` text and `2px` borders across every theme.

## 3. Motion, Transparency & Scaling

- **Reduced Motion:** Honors both the OS `prefers-reduced-motion: reduce` media query and the in-app **Reduced Motion** switch (`data-reduced-motion="true"`).
- **Reduced Transparency:** Honors both OS `prefers-reduced-transparency: reduce` and the in-app **Reduced Transparency** switch, replacing Liquid Glass and Fluent Mica `backdrop-filter` chrome with solid opaque surfaces.
- **Typography Scaling:** Supports `Small` (`14px`), `Default` (`15px`), and `Large` (`16.5px`) base type scales without breaking responsive grids or causing horizontal scrolling.

## 4. Mobile Touch & Viewport Ergonomics

- Primary touch targets meet `>= 38px–48px` height (`48px` on mobile bottom navigation tabs).
- Safe-area insets (`env(safe-area-inset-top)`, `env(safe-area-inset-bottom)`) prevent clipping on notched iPhones and gesture-bar Android phones.
- Verified **zero horizontal overflow** (`scrollWidth <= clientWidth`) at `390×844` (mobile), `820×1180` (tablet), and `1280×800` (desktop).
