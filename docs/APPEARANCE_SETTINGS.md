# Appearance & Themes Settings (`#/appearance`)

Tender LK provides a dedicated **Appearance & Themes** screen accessible from the desktop sidebar, topbar palette icon, the `⌘K` Command Palette, and the unified Settings Hub (`#/settings`).

## Available Controls

1. **Six Visual Theme Preview Cards:** Miniature live wireframes rendering each design system's real light or dark palette, border width, corner radius, and headline typography (**Apple Liquid Glass [Default]**, **Swiss Brutalism**, **Material 3 Expressive**, **Minimal / Linear**, **Microsoft Fluent 2**, and **Editorial Newspaper**). Selecting any card updates the entire app immediately.
2. **Color Appearance:** `System` (follows `prefers-color-scheme` live via `matchMedia`), `Light` *(default)*, or `Dark`.
3. **Glass Intensity (`Subtle` / `Balanced` / `Enhanced`):** Controls Apple Liquid Glass backdrop blur, frosted opacity, specular rim borders, and optical depth live (`Enhanced` is the default; see [`LIQUID_GLASS.md`](./LIQUID_GLASS.md)).
4. **Layout Density:** `Comfortable` *(default)* or `Compact` (reduces card padding, page margins, and control height from `38px` to `34px` for high-density scanning).
5. **Base Font Size:** `Small` (`14px`), `Default` (`15px`), or `Large` (`16.5px`).
6. **Accent Color Seed (7 Presets):** `Theme Default`, `Swiss Red`, `Deep Emerald`, `Cobalt Blue`, `Editorial Burgundy`, `Ochre Amber`, `Monochrome Slate` — automatically updating primary accents, `color-mix()` soft tints, and Material 3 tonal container roles in both Light and Dark modes.
7. **Accessibility Toggles:**
   - **Reduced Motion** (`data-reduced-motion="true"`, also honors OS `prefers-reduced-motion: reduce`)
   - **Reduced Transparency** (`data-reduced-transparency="true"`, disables Liquid Glass / Fluent blur and enforces opaque chrome)
   - **High Contrast Mode** (`data-high-contrast="true"`, pure black/white surfaces + `2px` borders)
8. **Reset Appearance:** One-click restore back to the canonical default — **Apple Liquid Glass (Light, Enhanced)** (`light`, `enhanced` glass, `comfortable`, `md`, `default` accent).

## Quick Theme & Mode Toggling (`⌘K` / Topbar)

- Press **`⌘K`** (macOS) or **`Ctrl+K`** (Windows/Linux) from anywhere in the app to open the **Command Palette** and toggle **Light / Dark mode** or switch design systems directly without leaving your current tender or filter view.
- The sticky topbar also exposes a single-click Light/Dark toggle and a shortcut directly to `#/appearance`.

## Zero-FOUC Pre-Paint Persistence

- Preferences are stored locally under `localStorage['tender-lk-appearance-v1']` (schema v2).
- [`public/theme-init.js`](../public/theme-init.js) runs synchronously in `<head>` **before React mounts**, reading `tender-lk-appearance-v1` (or migrating unmodified legacy defaults smoothly to **Apple Liquid Glass Light Enhanced**) and applying `data-design-system`, `data-theme`, `data-glass-intensity`, `data-density`, `data-font-size`, and accessibility attributes before frame 1 paints.
- Loading `theme-init.js` as an external same-origin script satisfies Tender LK's strict Content Security Policy (`script-src 'self'`, zero `'unsafe-inline'` scripts). It is also precached in [`public/sw.js`](../public/sw.js) for offline launches.

## Privacy & Credential Isolation

- Appearance settings store **display preferences only**.
- They never store or export Gemini API keys, GitHub tokens, business profiles, or private notes.
- Changing or resetting themes never modifies or deletes saved tenders, notes, or local crawled records in IndexedDB.
