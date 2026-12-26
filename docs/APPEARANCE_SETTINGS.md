# Appearance & Themes Settings (`#/appearance`)

Tender LK v1.2 introduces a dedicated **Appearance & Themes** screen accessible from the desktop sidebar, topbar palette icon, and the unified Settings Hub (`#/settings`).

## Available Controls

1. **Six Visual Theme Preview Cards:** Miniature live wireframes rendering each theme's real light or dark palette, border width, corner radius, and headline typography. Selecting any card switches the entire app immediately.
2. **Color Appearance:** `System` (follows `prefers-color-scheme` live via `matchMedia`), `Light`, or `Dark`.
3. **Layout Density:** `Comfortable` (default) or `Compact` (reduces card padding, page margins, and control height for high-density scanning).
4. **Base Font Size:** `Small` (`14px`), `Default` (`15px`), or `Large` (`16.5px`).
5. **Accent Color Seed (7 Presets):** `Theme Default`, `Swiss Red`, `Deep Emerald`, `Cobalt Blue`, `Editorial Burgundy`, `Ochre Amber`, `Monochrome Slate` — automatically updating primary accents and Material 3 tonal container roles.
6. **Accessibility Toggles:**
   - **Reduced Motion** (also honors OS `prefers-reduced-motion: reduce`)
   - **Reduced Transparency** (disables Liquid Glass / Fluent blur and enforces solid chrome)
   - **High Contrast Mode** (pure black/white surfaces + `2px` borders)
7. **Reset Appearance:** One-click restore back to default **Swiss Brutalism** (`system`, `comfortable`, `md`, `default` accent).

## Zero-FOUC Pre-Paint Persistence

- Preferences are stored locally under `localStorage['tender-lk-appearance-v1']`.
- [`public/theme-init.js`](../public/theme-init.js) runs synchronously in `<head>` **before React mounts**, reading `tender-lk-appearance-v1` (or migrating legacy v1.1 `tender-lk-prefs`) and setting `data-design-system` and `data-theme` before the browser paints frame 1.
- Loading `theme-init.js` as an external same-origin script satisfies Tender LK's strict Content Security Policy (`script-src 'self'`, zero `'unsafe-inline'` scripts). It is also precached in [`public/sw.js`](../public/sw.js) for offline launches.

## Privacy & Credential Isolation

- Appearance settings store **display preferences only**.
- They never store or export Gemini API keys, GitHub tokens, business profiles, or private notes.
- Changing or resetting themes never modifies or deletes saved tenders, notes, or local crawled records in IndexedDB.
