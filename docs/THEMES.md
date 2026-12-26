# Tender LK Theme Catalog (v1.5+)

Tender LK ships with **six genuinely distinct design systems** — not superficial accent swaps. Every theme defines its own typography pairing, border geometry, elevation physics, navigation framing, and adaptive light/dark palettes while sharing 100% of application business logic.

> See also [`UI_UX_GUIDELINES.md`](./UI_UX_GUIDELINES.md) and [`LIQUID_GLASS.md`](./LIQUID_GLASS.md).

## Theme 01 — Apple Liquid Glass (Default · Light, Enhanced)
- **Identity:** Pearl-frosted translucent floating chrome (sidebar rail, pill sticky topbar, floating mobile `4+More` dock) and layered frosted surfaces over a softly illuminated silver-pearl canvas (`#EEF3FA` light / `#080C14` dark).
- **Light / Dark Palette:** Primary ink `#14181F` / `#F5F7FA`, System Blue (`#0071E3` / `#2F93FF`), Emerald AI tint (`#0A7B56` / `#32D583`), `14px–26px` radii with pill (`999px`) buttons and specular inner rim borders.
- **Glass Intensity Levels:** Configurable live in **Appearance & Themes** (`#/appearance`) between **Enhanced (Default)** (`24px` card / `32px` chrome blur), **Balanced** (`18px` / `24px`), and **Subtle** (`10px` / `14px`).
- **Accent Preset Harmony:** Selecting any of the 7 accent seeds uses CSS tokens and `color-mix()` tinting so active pills, borders, and highlights stay visually harmonious on both light pearl glass and dark obsidian glass.
- **Important Disclosure:** CSS `backdrop-filter` and inset specular rims provide a **standards-compliant web interpretation** inspired by Apple's Human Interface Guidelines; they are **not** Apple's native Metal/SwiftUI Liquid Glass compositor. Enabling **Reduced Transparency** or **High Contrast Mode** cleanly disables blur and enforces crisp opaque surfaces (`#FFFFFF` / `#161B26`).

## Theme 02 — Swiss Brutalism
- **Identity:** International Typographic Style + restrained digital brutalism built for rapid high-contrast procurement scanning.
- **Light Palette:** Canvas `#F4F3EE`, Surface `#FFFFFF`, Ink `#111111`, Borders `1.5px solid #111111`, Accent `#D62323`.
- **Dark Palette:** Canvas `#0E0E0D`, Surface `#161614`, Ink `#F4F3EE`, Borders `#E5E4DC`, Accent `#FF453A`.
- **Signature Traits:** Sharp `0px` corners across cards, pills, and `<SlidingTabs />`, uppercase structural headings (`01 //`, `02`), bold tabular KPI numerals, solid offset primary CTA shadows, zero gradients or blur.

## Theme 03 — Material 3 Expressive
- **Identity:** Google Material 3 tonal surface container hierarchy (`#F7FAF7` canvas, `#EEF4EF` container, `#E1ECE4` active rail in light; `#101412` / `#1B211E` in dark), expressive `20px–26px` card shapes, and full-pill (`999px`) controls.
- **Dynamic Color Support:** Choosing any of the 7 accent presets in **Appearance & Themes** dynamically updates `--brand`, `--m3-primary-container`, and `--m3-on-primary-container` (with `color-mix()` harmonization) for both light and dark modes.

## Theme 04 — Minimal / Linear-Inspired
- **Identity:** High-density neutral workspace built for keyboard-first desktop analysis (`/` focuses search, `⌘K` opens Command Palette).
- **Light / Dark Palette:** Pure neutral `#FAFAFB` / `#0A0B0E`, crisp `1px` borders (`#E5E7EB` / `#22252E`), Indigo accent (`#4F46E5` / `#818CF8`), compact `6px–10px` radii, flat zero-distraction tables and rows.

## Theme 05 — Microsoft Fluent 2
- **Identity:** Web-compatible Fluent 2 elevation layers, Mica-tinted neutral canvas (`#F3F3F3` / `#202020`), crisp `4px`/`8px` corners, Fluent Blue (`#0F6CBD` / `#479EF5`), and signature vertical left-edge brand indicator bar on active navigation items.
- **Performance Fallback:** Enabling **Reduced Transparency** replaces translucent navigation chrome with solid opaque surfaces on lower-power devices.

## Theme 06 — Editorial / Financial Newspaper
- **Identity:** Broadsheet procurement briefing terminal pairing `Newsreader` / `Georgia` serif display headlines with crisp sans-serif controls.
- **Light / Dark Palette:** Warm newsprint `#FAF7F2` / `#141210`, double-rule masthead headers (`3px double`), burgundy (`#7C1D26` / `#E07A84`) and navy accents, `2px` editorial corners, top-accented KPI cards.

## Visual Verification Matrix

All six themes are verified across both Light and Dark modes at Desktop (`1440×900` / `1280×800`), Tablet (`820×1180`), and Mobile (`390×844`) viewports, enforcing WCAG 2.2 AA contrast, **0 console errors**, **0 page errors**, and **0 horizontal overflow issues**.
