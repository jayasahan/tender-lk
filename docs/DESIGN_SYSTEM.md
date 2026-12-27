# Tender LK Design System Architecture (v1.5+)

Tender LK ships a modular, CSS-variable-driven **multi-design-system architecture** in a single lightweight CSS bundle (`<= 16 kB` gzip) with zero runtime CSS-in-JS overhead. **Apple Liquid Glass (Light, Enhanced)** is the canonical default design system.

> For comprehensive design principles, fluidity rules, accessibility gates, and the PR contribution checklist, see **[UI_UX_GUIDELINES.md](./UI_UX_GUIDELINES.md)**.

## 1. File Layout

```
src/styles/
├── index.css                     # Deterministic import order
├── tokens.css                    # Semantic tokens, --ease-fluid, --status-info, --shadow-pop, density, font-scale, a11y overrides
├── base.css                      # Reset, typography, .tabular-nums, WCAG 2.2 AA focus rings, skip link, print stylesheet
├── layout.css                    # Grouped collapsible sidebar, sticky topbar, .kpi-grid-4, mobile floating 4+More dock
├── components.css                # Semantic UI primitives (KPI/tender cards, .region-tile, .interactive-row, .responsive-cards tables, modals, SlidingTabs, CommandPalette)
├── motion.css                    # Flicker-free GPU motion (--ease-fluid, .smooth-expand, .popover-in, .live-dot, .spin, skeletons)
├── calendar.css                  # Expandable month/grid deadline calendar styles
└── themes/
    ├── apple-liquid-glass.css    # Theme 01 (Default — Light, Enhanced; Subtle/Balanced/Enhanced Glass Intensity)
    ├── swiss-brutalism.css       # Theme 02
    ├── material-3-expressive.css # Theme 03
    ├── minimal-linear.css        # Theme 04
    ├── fluent-2.css              # Theme 05
    └── editorial-newspaper.css   # Theme 06
```

## 2. Core UI & Navigation Primitives

- **[`SlidingTabs`](../src/components/SlidingTabs.tsx):** FLIP-measured sliding pill tab/segmented switcher (`variant="track" | "segmented" | "compact"`) with arrow-key navigation and reduced-motion snap fallback.
- **[`CommandPalette`](../src/components/CommandPalette.tsx):** `⌘K` / `Ctrl+K` modal palette for instant route navigation, tender lookup, and quick Light/Dark or design-system switching.
- **Balanced Grids & Interactive Primitives:** `.kpi-grid-4` (`4×2` desktop / `2×4` mobile), `.region-tile` (clickable province/district cards), `.interactive-row` (hoverable list rows), `.data-table.responsive-cards` (mobile card-stacked tables at `<= 760px`), and `.live-dot` (cloud telemetry indicator).

## 3. Scoped Root Attributes

Theme switching mutates attributes on `<html>` (`document.documentElement`) via [`src/lib/themeEngine.ts`](../src/lib/themeEngine.ts) and the synchronous pre-paint loader [`public/theme-init.js`](../public/theme-init.js):

| Attribute | Values | Responsibility |
| --- | --- | --- |
| `data-design-system` | `apple-liquid-glass` *(default)* \| `swiss-brutalism` \| `material-3-expressive` \| `minimal-linear` \| `fluent-2` \| `editorial-newspaper` | Selects full design-system palette, typography, geometry, elevation, chrome materials |
| `data-theme` | `light` *(default)* \| `dark` | Resolved light or dark surface/ink tokens |
| `data-glass-intensity` | `enhanced` *(default)* \| `balanced` \| `subtle` | Controls Apple Liquid Glass blur, translucency, specular rim, and optical depth |
| `data-density` | `comfortable` \| `compact` | Adjusts spacing, padding, control height (`38px` vs `34px`) |
| `data-font-size` | `sm` \| `md` \| `lg` | Base reading scale (`14px`, `15px`, `16.5px`) |
| `data-reduced-motion` | `true` \| `false` | Collapses transitions/animations to `0.01ms` / `none` |
| `data-reduced-transparency` | `true` \| `false` | Disables `backdrop-filter` blur & enforces opaque readable chrome |
| `data-high-contrast` | `true` \| `false` | Forces pure black/white surfaces and `2px` borders |

## 4. Core Semantic Tokens

All components consume semantic custom properties rather than hard-coded hex colors:

- **Surfaces:** `--bg-canvas`, `--bg-surface`, `--bg-surface-elevated`, `--bg-subtle`, `--bg-hover`, `--bg-sidebar`, `--bg-topbar`
- **Ink:** `--text-primary`, `--text-secondary`, `--text-tertiary`
- **Borders:** `--border-hairline`, `--border-strong`, `--border-width`, `--border-card-width`
- **Brand & AI Accents:** `--brand`, `--brand-hover`, `--brand-soft`, `--brand-text`, `--brand-on`, `--ai-accent`, `--ai-hover`, `--ai-soft`, `--ai-on` (harmonized with `color-mix()` accent presets)
- **Material 3 Tonal Roles:** `--m3-primary-container`, `--m3-on-primary-container`
- **Status:** `--status-ok`, `--status-info`, `--status-warn`, `--status-danger`, `--status-muted` (plus `-bg` variants: `--status-ok-bg`, `--status-info-bg`, `--status-warn-bg`, `--status-danger-bg`, `--status-muted-bg`)
- **Geometry & Depth:** `--radius-xs`..`--radius-lg`, `--radius-pill`, `--radius-btn`, `--shadow-sm`..`--shadow-lg`, `--shadow-pop`, `--chrome-blur`, `--chrome-specular`
- **Motion Curves:** `--ease-fluid` (`cubic-bezier(0.2, 0.8, 0.2, 1)`), `--ease-spring`, `--ease-snappy`, `--ease-standard`, `--duration-fast`, `--duration-med`

## 5. How to Add a New Theme (Theme 07+)

1. Create `src/styles/themes/<theme-id>.css` scoping `[data-design-system='<theme-id>']` (light) and `[data-design-system='<theme-id>'][data-theme='dark']` (dark).
2. Import it in `src/styles/index.css` right after the existing theme imports.
3. Add the theme's `DesignSystemId` union member and `DesignSystemMeta` preview palette in [`src/lib/themeEngine.ts`](../src/lib/themeEngine.ts).
4. Add the theme ID to the `valid` allowlist in [`public/theme-init.js`](../public/theme-init.js).
5. Run `npm test` and verify Light/Dark contrast, Reduced Transparency, High Contrast, and zero horizontal overflow across `390×844`, `820×1180`, and `1440×900` (see [`UI_UX_GUIDELINES.md`](./UI_UX_GUIDELINES.md)).


## v1.6.0 Update
- **Brand & UX:** Official Folded T identity ([BRAND_GUIDELINES.md](BRAND_GUIDELINES.md)), animated paper-fold cold splash ([SPLASH_SCREEN.md](SPLASH_SCREEN.md)), subtle 4-color Gemini glow ([INTERACTION_DESIGN.md](INTERACTION_DESIGN.md)), and Vessa-inspired fluid shell ([UI_UX_GUIDELINES.md](UI_UX_GUIDELINES.md)).
- **Procurement Intelligence & Productivity:** Multilingual EN/SI/TA deadline extraction with provenance ([DEADLINE_EXTRACTION.md](DEADLINE_EXTRACTION.md)), Extraction Review Queue (`#/review`, [DOCUMENT_REVIEW.md](DOCUMENT_REVIEW.md)), Personal Tender Inbox (`#/inbox`, [TENDER_INBOX.md](TENDER_INBOX.md)), Unified Workspace & Quote Matrix ([TENDER_WORKSPACE.md](TENDER_WORKSPACE.md)), 5-format privacy-first briefs ([SHARING_AND_BRIEFS.md](SHARING_AND_BRIEFS.md)), local explainable personalization ([PERSONALIZATION.md](PERSONALIZATION.md)), and Gemini Concise/Detailed modes with cancellation ([AI_QUALITY.md](AI_QUALITY.md)).
- **Quality & Performance:** 12 lazy-loaded route chunks keeping initial JS at ~182.3 kB gzip (`<= 196 kB` budget), 117 passing automated tests across 23 files, zero additional recurring infrastructure cost ($0).
