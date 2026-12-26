# Tender LK Theme Catalog (v1.2)

Tender LK ships with **six genuinely distinct design systems** — not superficial accent swaps. Every theme defines its own typography pairing, border geometry, elevation physics, navigation framing, and adaptive light/dark palettes while sharing 100% of application business logic.

## Theme 01 — Swiss Brutalism (Default)
- **Identity:** International Typographic Style + restrained digital brutalism built for rapid procurement scanning.
- **Light Palette:** Canvas `#F4F3EE`, Surface `#FFFFFF`, Ink `#111111`, Borders `1.5px solid #111111`, Accent `#D62323`.
- **Dark Palette:** Canvas `#0E0E0D`, Surface `#161614`, Ink `#F4F3EE`, Borders `#E5E4DC`, Accent `#FF453A`.
- **Signature Traits:** Sharp `0px` corners, uppercase structural headings (`01 //`, `02`), bold `34px` tabular KPI numerals, solid offset primary CTA shadow (`3px 3px 0`), zero gradients or blur.

## Theme 02 — Apple Liquid Glass (Web-Compatible Interpretation)
- **Identity:** Translucent floating sidebar, pill-shaped sticky topbar, and floating mobile bottom dock over crisp, visually stable tender cards.
- **Light / Dark Palette:** Apple system grays (`#F2F2F7` / `#000000`), System Blue (`#007AFF` / `#0A84FF`), Emerald AI tint (`#0A6847` / `#30D158`), `18px–24px` radii.
- **Important Disclosure:** CSS `backdrop-filter: saturate(190%) blur(24px)` and inset specular highlights provide a **standards-compliant web interpretation** of Apple Liquid Glass; they are **not** Apple's native Metal/SwiftUI Liquid Glass compositor. Glass is applied selectively to navigation chrome and modal overlays — never indiscriminately across tender text cards — and degrades cleanly when **Reduced Transparency** is enabled.

## Theme 03 — Material 3 Expressive
- **Identity:** Google Material 3 tonal surface container hierarchy (`#F7FAF7` canvas, `#EEF4EF` container, `#E1ECE4` active rail), expressive `20px–26px` card shapes, and full-pill (`999px`) controls.
- **Dynamic Color Support:** Choosing any of the 7 accent presets in **Appearance & Themes** updates `--brand`, `--m3-primary-container`, and `--m3-on-primary-container` dynamically for both light and dark modes.

## Theme 04 — Minimal / Linear-Inspired
- **Identity:** High-density neutral workspace built for keyboard-first desktop analysis (`/` focuses search).
- **Light / Dark Palette:** Pure neutral `#FAFAFB` / `#0A0B0E`, crisp `1px` borders (`#E5E7EB` / `#22252E`), Indigo accent (`#4F46E5` / `#818CF8`), compact `6px–10px` radii, flat zero-distraction tables.

## Theme 05 — Microsoft Fluent 2
- **Identity:** Web-compatible Fluent 2 elevation layers, Mica-tinted neutral canvas (`#F3F3F3` / `#202020`), crisp `4px`/`8px` corners, and signature vertical left-edge brand indicator bar on active navigation items.
- **Performance Fallback:** Enabling **Reduced Transparency** replaces translucent navigation chrome with solid surfaces on lower-power devices.

## Theme 06 — Editorial / Financial Newspaper
- **Identity:** Broadsheet procurement briefing terminal pairing `Newsreader` / `Georgia` serif display headlines with crisp sans-serif controls.
- **Light / Dark Palette:** Warm newsprint `#FAF7F2` / `#141210`, double-rule masthead headers (`3px double`), burgundy (`#7C1D26` / `#E07A84`) and navy (`#1D3557` / `#8AB4E8`) accents, `2px` editorial corners, top-accented KPI cards.

## Visual Verification Matrix

All six themes were verified in headless Chromium across both Light and Dark modes (`1280×800`), plus Mobile (`390×844`) and Tablet (`820×1180`) viewports, with **0 console errors**, **0 page errors**, and **0 horizontal overflow issues**.
