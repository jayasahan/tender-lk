# Tender LK — Canonical UI/UX & Motion Engineering Guidelines (v1.5+)

This handbook is the authoritative reference for all interface design, multi-theme styling, motion physics, responsive ergonomics, and accessibility engineering in **Tender LK**. Every new page, component, or visual refinement should follow these standards so the platform stays fast, scannable, calm, and cohesive across all six selectable design systems.

---

## 1. Design Philosophy & Fluidity Principles

Tender LK is a high-stakes procurement intelligence workspace for Sri Lankan suppliers, contractors, and analysts. Drawing inspiration from modern fluid workspaces (such as Vessa's tactile rhythm and effortless scannability), our visual language balances optical craft with institutional clarity:

1. **Tactile Surface Hierarchy:** Establish clear visual depth through semantic surface tiers (`--bg-canvas` → `--bg-subtle` → `--bg-surface` → `--bg-surface-elevated`) and crisp borders rather than noisy drop shadows or decorative gradients.
2. **Spatial Continuity:** State changes should guide the eye instead of teleporting. Active selections glide smoothly across siblings (`<SlidingTabs />`), secondary panels unfold via smooth grid-row expansion (`.smooth-expand`), and KPI skeletons match the exact final grid geometry to eliminate layout shift (CLS).
3. **Effortless Scanability:** Critical procurement signals — closing countdowns, status badges, procuring entities, province/district scope, and reference numbers — must be readable at a glance with strong typographic hierarchy and tabular numeric alignment.
4. **Restraint & Zero Gimmicks:** No loud neon SaaS rainbows, no scroll-jacking, no gratuitous splash animations, and no artificial delays on navigation. Every pixel and millisecond of motion must serve comprehension or responsiveness.
5. **Honest Data Representation:** Never fabricate missing tender fields. Display explicit `—` or `Deadline Unspecified` states, separate verified live connectors from cataloged registry sources, and anchor all dates and clocks to `Asia/Colombo` (LKT).

---

## 2. Multi-Theme Architecture Rules

Tender LK ships **six genuinely distinct design systems** in a single modular CSS bundle with zero runtime CSS-in-JS overhead:

| Code | ID (`data-design-system`) | Character | Default Mode |
| --- | --- | --- | --- |
| `01` | `apple-liquid-glass` **(Default)** | Pearl-frosted translucent glass, cool sky ambient light, specular rims, pill chrome, configurable Glass Intensity (`Subtle` / `Balanced` / `Enhanced`) | Light (`Enhanced`) |
| `02` | `swiss-brutalism` | Sharp `0px` corners, high-contrast archival paper & press ink, `1.5px` rules, solid offset shadows | Light / Dark |
| `03` | `material-3-expressive` | Tonal surface container hierarchy, expressive `20px–26px` radii, full-pill controls, dynamic tonal accent roles | Light / Dark |
| `04` | `minimal-linear` | High-density neutral keyboard workspace, hairline `1px` borders, `6px–10px` radii | Light / Dark |
| `05` | `fluent-2` | Web-compatible Mica canvas, `4px`/`8px` corners, left-edge vertical brand indicator on active navigation | Light / Dark |
| `06` | `editorial-newspaper` | Warm broadsheet newsprint, `Newsreader` / `Georgia` serif display headlines, double-rule mastheads | Light / Dark |

### Mandatory Multi-Theme Engineering Rules

- **Apple Liquid Glass Light (Enhanced) is the canonical default:** Fresh installs and **Reset Appearance** always restore `data-design-system="apple-liquid-glass"`, `data-theme="light"`, `data-glass-intensity="enhanced"`.
- **Zero hardcoded theme hex colors inside components:** Components must never hardcode light/dark backgrounds, text grays, or borders (e.g., `#ffffff`, `#f3f4f6`, `#111827`). Always use semantic tokens (`--bg-surface`, `--bg-canvas`, `--bg-hover`, `--text-primary`, `--text-secondary`, `--border-hairline`, `--brand`, `--status-*`) and shared semantic classes (`.surface`, `.kpi-card`, `.region-tile`, `.interactive-row`, `.badge-*`, `.btn-*`).
- **`color-mix()` Accent Harmony:** All 7 accent presets (`Theme Default`, `Swiss Red`, `Deep Emerald`, `Cobalt Blue`, `Editorial Burgundy`, `Ochre Amber`, `Monochrome Slate`) derive harmonious hover, soft tint, subtle border, and focus tones via CSS tokens and `color-mix()` — never jarring raw overrides that clash with frosted glass or dark obsidian surfaces.
- **Strict Zero-FOUC Pre-Paint Initialization:** [`public/theme-init.js`](../public/theme-init.js) runs synchronously in `<head>` before React mounts, reading `localStorage['tender-lk-appearance-v1']` and setting `data-design-system`, `data-theme`, `data-glass-intensity`, `data-density`, `data-font-size`, and accessibility attributes before first paint. It must remain a same-origin external script to comply with strict CSP (`script-src 'self'`, zero `'unsafe-inline'`) and stay precached in [`public/sw.js`](../public/sw.js).
- **Theme-Agnostic Geometry:** Always reference `--radius-xs`..`--radius-lg`, `--radius-pill`, `--radius-btn`, and `--border-width` so sharp `0px` themes (Swiss Brutalism) and pill-rounded themes (Apple Liquid Glass, Material 3) automatically honor their design grammar.

---

## 3. Layout & Navigation Shell Standards

### Desktop & Tablet Shell (`> 860px`)
- **Grouped Collapsible Floating Rail:** Fixed left navigation rail (`256px` expanded → `78px` icon rail collapsed via `.sidebar-collapsed`) organized into logical domain groups (Intelligence, Discovery, Workspace, System) with `aria-current="page"` and live tabular count badges.
- **Sticky Frosted Topbar:** Houses the global expandable procurement search (`/` shortcut), quick Command Palette trigger (`⌘K` / `Ctrl+K`), live `Asia/Colombo` clock (`LiveSriLankaClock`), and instant Light/Dark + Appearance shortcuts.
- **Contextual Sub-Navigation (`<SlidingTabs />`):** Use [`SlidingTabs.tsx`](../src/components/SlidingTabs.tsx) for view switchers (`variant="segmented"`), horizontal tab tracks (`variant="track"`), and dense inline switches (`variant="compact"`). Never build bespoke uncoordinated tab strips with jump-cut active states.
- **Command Palette (`⌘K` / `Ctrl+K`):** Provides instant keyboard access to all routes, tender search results, quick Light/Dark toggling, and theme switching inside an accessible modal dialog.

### Mobile Shell (`<= 860px`)
- **Floating `4 + More` Bottom Dock:** Replaces the desktop sidebar with a thumb-reachable 5-slot bottom dock (4 primary destinations + `More` overflow sheet for secondary pages), respecting `env(safe-area-inset-bottom)` and `env(safe-area-inset-top)`.
- **Safe-Area Main Stage Padding:** `.main-stage` reserves bottom clearance (`calc(var(--mobile-tab-height) + env(safe-area-inset-bottom) + 22px)`) so floating dock chrome never obscures the last card, pagination button, or toast notification.

### Balanced Grid Rhythm
- **KPI Metrics Grid (`.kpi-grid-4`):** Use `.kpi-grid-4` for 8-card metric strips so desktop renders **two symmetric rows of 4 cards** (`4 × 2`) and tablet/mobile renders **4 symmetric rows of 2 cards** (`2 × 4`) — eliminating the awkward `6 + 2` orphan row.
- **Zero-CLS Loading Parity:** [`LoadingSkeleton.tsx`](../src/components/LoadingSkeleton.tsx) must mirror the exact grid class (`.kpi-grid-4`) and card counts (`8` KPI skeletons, briefing strip shimmer, `6` tender skeletons) of [`DashboardPage.tsx`](../src/pages/DashboardPage.tsx).
- **Interactive Lists & Region Tiles:** Use `.region-tile` for clickable province/district tiles and `.interactive-row` for clickable list rows (such as Recently Viewed tenders) instead of one-off inline borders and backgrounds.

---

## 4. Motion & Micro-Interaction Physics

All motion lives in [`src/styles/motion.css`](../src/styles/motion.css), [`src/styles/tokens.css`](../src/styles/tokens.css), and [`src/lib/motion.ts`](../src/lib/motion.ts) with zero third-party animation runtimes.

### Easing & Duration Budgets

| Token / Pattern | Value | Usage |
| --- | --- | --- |
| `--ease-fluid` | `cubic-bezier(0.2, 0.8, 0.2, 1)` | Primary fluid curve for sliding pills, popovers, accordions, hover lifts |
| `--ease-spring` | `cubic-bezier(0.22, 1, 0.36, 1)` | Structural rails, modals, mobile bottom sheets |
| `--ease-snappy` | `cubic-bezier(0.16, 1, 0.3, 1)` | Subtle page settle (`opacity: 0.94 -> 1`, `translateY(3px -> 0)`) |
| `--duration-fast` | `120ms` | Button hover/press, border/color shifts |
| `--duration-med` | `180ms` | Segmented pills, theme surface transitions, popover entrances |
| Structural Budget | `200ms–340ms` | Sidebar collapse (`220ms`), `.smooth-expand` (`220ms`), `useAnimatedNumber` (`260ms`), mobile sheets (`220ms–300ms`). **Never exceed `340ms` for interactive UI transitions.** |

### Canonical Motion Primitives

- **FLIP Sliding Indicator (`<SlidingTabs />`):** Measures the active tab's bounding rect and glides a single hardware-accelerated background pill using `transform` and `width` along `--ease-fluid`.
- **Smooth Grid Accordions (`.smooth-expand` + `.smooth-expand-inner`):** Animates `grid-template-rows: 0fr` → `1fr` (triggered by `.is-open` / `data-open="true"`) with `overflow: hidden; min-height: 0` on the inner wrapper — used for Explore's **More Filters** drawer and Calendar day expansion.
- **Elevated Popovers (`.popover-in` + `--shadow-pop`):** Crisp, short-travel entrance for dropdown menus (`UniversalRefreshMenu`, overflow sheets) with clean elevation.
- **Telemetry Pulse (`.live-dot`):** Subtle breathing green indicator next to **Last Cloud Sync** when ingestion is healthy — restrained cadence, automatically paused under reduced motion.
- **Loading Spinners (`.spin`):** Smooth continuous rotation reserved strictly for active refresh/sync operations.
- **KPI Numerals (`useAnimatedNumber`):** `260ms` `easeOutCubic` integer count-up via `requestAnimationFrame` that snaps instantaneously when reduced motion is active.

### Strict Anti-Flicker Prohibitions

1. **NEVER use root `document.startViewTransition()` for hash route navigation:** React updates asynchronously on `hashchange`, and root document snapshots tear down active `backdrop-filter` glass layers in Chromium and WebKit, causing visible white/blank flashing on every navigation click. Keep [`runViewTransition`](../src/lib/motion.ts) synchronous and rely on `.page-transition-stage` (`opacity: 0.94 -> 1`).
2. **NEVER apply `transform: scale()` on elements with `backdrop-filter`:** Scaling translucent glass buttons, cards, or navigation chrome triggers compositor layer re-rasterization flashes on click. Use `translateY(0.5px)` or crisp border/shadow transitions instead.
3. **NEVER attach JavaScript scroll listeners for visual effects:** All transitions must run via CSS compositor properties (`transform`, `opacity`) or lightweight `ResizeObserver` measurements.
4. **Mandatory Reduced-Motion Parity:** Every animation and transition must obey both `@media (prefers-reduced-motion: reduce)` and `[data-reduced-motion='true']`, collapsing durations to `0.01ms` / `none`.

---

## 5. Typography & Data Discipline

- **Tabular Numerals Everywhere (`.tabular-nums`):** Apply `font-variant-numeric: tabular-nums` (or the `.tabular-nums` helper class) to **all** KPI values, chip counts, dates, countdown timers, LKR/USD amounts, reference counts, and table numbers so digits never jitter during live clock ticks or animated count-ups.
- **Consistent Page Header Rhythm:**
  - `.page-eyebrow`: Monospace uppercase index / date line (`01 // Saturday, Dec 26, 2026 · Asia/Colombo`).
  - `.page-title`: Display heading (`clamp(22px, 2.4vw, 30px)`, `--heading-tracking`).
  - `.page-subtitle`: Concise context capped at `72ch`.
- **Horizontal Quick-Filter Chip Strips:** Status chip bars (e.g., Explore's `All / Open / Closing Soon / Amended / Closed` strip) scroll horizontally with smooth momentum on narrow screens, display synchronized tabular counts, and never drop or desync primary dropdown filters.
- **Responsive Card-Stacked Tables (`.data-table.responsive-cards`):** On narrow viewports (`<= 760px`), tables carrying `.responsive-cards` collapse cleanly into stacked cards displaying each cell's `data-label` attribute — eliminating cramped horizontal table scrolling while keeping all actions accessible.

---

## 6. Accessibility, Touch Ergonomics & Verification

- **WCAG 2.2 Level AA Contrast:** Maintain `>= 4.5:1` for body text and `>= 3:1` for large text, icons, and UI boundaries across **all 6 themes in both Light and Dark modes**. Never convey status by color alone — pair color with explicit text labels and semantic icons.
- **Keyboard & Focus Discipline:**
  - Visible `:focus-visible` ring (`2.5px solid var(--brand)`, `outline-offset: 2px`) on every interactive control.
  - Card titles that open detail views must place a `<button type="button" className="tender-title-btn">` **inside** the `<h3 className="tender-title">` (preserving the heading role for screen readers while making the action keyboard-focusable and activatable via `Enter`/`Space`).
  - `<SlidingTabs />` supports `role="tablist"` / `role="tab"`, `aria-selected`, and `ArrowLeft` / `ArrowRight` / `Home` / `End` roving keyboard navigation.
  - `⌘K` Command Palette uses `role="dialog"` / `aria-modal="true"`, `Escape` dismissal, keyboard list navigation, and focus restoration.
  - Toggle buttons (Save, Compare, Quick Status Chips) expose `aria-pressed`.
- **Touch Target Ergonomics:** Primary interactive controls on mobile must meet `>= 44px` comfortable touch area (`48px` minimum height on mobile dock items). Remove blue mobile tap flashes via `-webkit-tap-highlight-color: transparent` while preserving visual `:active` feedback.
- **Reduced Transparency & High Contrast Fallbacks:** Every new frosted/translucent surface must degrade to solid high-contrast surfaces under `[data-reduced-transparency='true']`, `@media (prefers-reduced-transparency: reduce)`, and `[data-high-contrast='true']` (`2px` borders, `#FFFFFF`/`#000000`).
- **Viewport Overflow Verification Matrix:** Verify **zero horizontal overflow** (`document.documentElement.scrollWidth <= window.innerWidth`) across:
  - Mobile: `390 × 844`
  - Tablet: `820 × 1180`
  - Desktop: `1440 × 900`
- **Performance Budgets:** Keep Initial JS `<= 196 kB` gzip, CSS `<= 16 kB` gzip, and lazy route chunks (e.g., `GeographicMapPage`) `<= 25 kB` gzip (see [`PERFORMANCE_BUDGETS.md`](./PERFORMANCE_BUDGETS.md)).

---

## 7. Component Contribution Checklist (Future PRs)

Before merging any UI change into Tender LK, confirm every item:

- [ ] **Semantic Tokens Only:** Zero hardcoded light/dark hex values in TSX or component CSS; uses `--bg-*`, `--text-*`, `--border-*`, `--brand*`, `--status-*`, `--radius-*`.
- [ ] **Multi-Theme Visual Check:** Verified in **Apple Liquid Glass (Light & Dark)** and **Swiss Brutalism (Light & Dark)** at minimum (plus quick sanity pass on Material 3, Minimal/Linear, Fluent 2, Editorial).
- [ ] **Fluid Motion Compliance:** Uses `--ease-fluid`, `<SlidingTabs />`, `.smooth-expand`, or `.popover-in`; zero root `startViewTransition`, zero `transform: scale()` on `backdrop-filter` elements; snaps cleanly under `data-reduced-motion="true"`.
- [ ] **Tabular Data Discipline:** All counters, dates, countdowns, and financial figures carry `tabular-nums`; tables use `.data-table.responsive-cards` with `data-label` attributes.
- [ ] **Accessibility & Keyboard:** Semantic buttons/headings (no clickable `<div>`/`<h3>`), `aria-label`/`aria-pressed` on icon/toggle buttons, visible `:focus-visible` ring, Reduced Transparency and High Contrast fallbacks verified.
- [ ] **Responsive & Budget Gate:** Zero horizontal overflow at `390×844`, `820×1180`, and `1440×900`; `npm test` and `npm run build` pass within CSS/JS budgets.
