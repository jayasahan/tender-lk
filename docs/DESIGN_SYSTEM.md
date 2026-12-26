# Tender LK Design System Architecture (v1.2)

Tender LK v1.2 replaces the v1.1 monolithic `design-system.css` with a modular, CSS-variable-driven multi-design-system architecture shipped in a **single lightweight CSS bundle (`41.3 kB` raw / `8.1 kB` gzip)** with zero runtime CSS-in-JS overhead.

## 1. File Layout

```
src/styles/
├── index.css                     # Deterministic import order
├── tokens.css                    # Semantic tokens + density, font-scale, reduced-motion, reduced-transparency, high-contrast
├── base.css                      # Reset, typography, WCAG 2.2 AA focus rings, skip link, print stylesheet
├── layout.css                    # Desktop sidebar, sticky topbar, responsive grids, mobile bottom tab bar
├── components.css                # Semantic UI primitives (KPI cards, tender cards, tables, modals, crawler panel, theme gallery)
└── themes/
    ├── swiss-brutalism.css       # Theme 01 (Default)
    ├── apple-liquid-glass.css    # Theme 02
    ├── material-3-expressive.css # Theme 03
    ├── minimal-linear.css        # Theme 04
    ├── fluent-2.css              # Theme 05
    └── editorial-newspaper.css   # Theme 06
```

## 2. Scoped Root Attributes

Theme switching mutates attributes on `<html>` (`document.documentElement`) via [`src/lib/themeEngine.ts`](../src/lib/themeEngine.ts) and the synchronous pre-paint loader [`public/theme-init.js`](../public/theme-init.js):

| Attribute | Values | Responsibility |
| --- | --- | --- |
| `data-design-system` | `swiss-brutalism` \| `apple-liquid-glass` \| `material-3-expressive` \| `minimal-linear` \| `fluent-2` \| `editorial-newspaper` | Selects full design-system palette, typography, geometry, elevation, chrome materials |
| `data-theme` | `light` \| `dark` | Resolved light or dark surface/ink tokens |
| `data-density` | `comfortable` \| `compact` | Adjusts spacing, padding, control height (`38px` vs `34px`) |
| `data-font-size` | `sm` \| `md` \| `lg` | Base reading scale (`14px`, `15px`, `16.5px`) |
| `data-reduced-motion` | `true` \| `false` | Collapses transitions/animations to `0.01ms` |
| `data-reduced-transparency` | `true` \| `false` | Disables `backdrop-filter` blur & enforces opaque readable chrome |
| `data-high-contrast` | `true` \| `false` | Forces pure black/white surfaces and `2px` borders |

## 3. Core Semantic Tokens

All components consume semantic custom properties rather than hard-coded hex colors:

- **Surfaces:** `--bg-canvas`, `--bg-surface`, `--bg-surface-elevated`, `--bg-subtle`, `--bg-hover`, `--bg-sidebar`, `--bg-topbar`
- **Ink:** `--text-primary`, `--text-secondary`, `--text-tertiary`
- **Borders:** `--border-hairline`, `--border-strong`, `--border-width`, `--border-card-width`
- **Brand & AI Accents:** `--brand`, `--brand-hover`, `--brand-soft`, `--brand-text`, `--brand-on`, `--ai-accent`, `--ai-hover`, `--ai-soft`, `--ai-on`
- **Material 3 Tonal Roles:** `--m3-primary-container`, `--m3-on-primary-container`
- **Status:** `--status-ok`, `--status-warn`, `--status-danger`, `--status-muted` (plus `-bg` variants)
- **Geometry & Depth:** `--radius-xs`..`--radius-lg`, `--radius-pill`, `--radius-btn`, `--shadow-sm`..`--shadow-lg`, `--chrome-blur`, `--chrome-specular`

## 4. How to Add a New Theme (Theme 07+)

1. Create `src/styles/themes/<theme-id>.css` scoping `[data-design-system='<theme-id>']` (light) and `[data-design-system='<theme-id>'][data-theme='dark']` (dark).
2. Import it in `src/styles/index.css` right after the existing theme imports.
3. Add the theme's `DesignSystemId` union member and `DesignSystemMeta` preview palette in `src/lib/themeEngine.ts`.
4. Add the theme ID to the `valid` allowlist in `public/theme-init.js`.
5. Run `npm test` and verify both light and dark contrast across Desktop, Tablet, and Mobile viewports.
