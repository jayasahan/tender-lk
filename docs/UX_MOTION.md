# UX Fluidity & Motion Architecture (`src/styles/motion.css`, `src/lib/motion.ts`)

Tender LK implements native-feeling, flicker-free fluidity across every view using zero external animation libraries and strictly GPU-composited transitions.

> For full motion governance and PR requirements, see **[UI_UX_GUIDELINES.md](./UI_UX_GUIDELINES.md)**.

## 1. Core Easing & Duration Budget

- **`--ease-fluid: cubic-bezier(0.2, 0.8, 0.2, 1)`:** Primary tactile curve used across FLIP sliding pills, smooth accordions, popover entrances, and interactive tile/row transitions.
- **`--ease-spring: cubic-bezier(0.22, 1, 0.36, 1)` & `--ease-snappy: cubic-bezier(0.16, 1, 0.3, 1)`:** Used for structural sidebar collapse, modals, mobile bottom sheets, and zero-flash page settle.
- **Tight Duration Budget (`120ms–340ms`):** Micro-interactions run in `120ms`, UI state transitions and popovers in `140ms–220ms`, and structural rails/sheets/counters in `220ms–340ms` so the interface always feels immediate.

## 2. Key Motion & Interaction Primitives

- **FLIP Sliding Indicator (`<SlidingTabs />`):** Measures the active tab/segment geometry and smoothly glides a shared active pill via GPU `transform` + `width` along `--ease-fluid` (used in Explore's Cards/Table toggle and contextual sub-navs).
- **Smooth Grid Accordions (`.smooth-expand` + `.smooth-expand-inner`):** Animates `grid-template-rows: 0fr` → `1fr` (`data-open="true"` / `.is-open`) for Explore's **More Filters** drawer and Calendar day detail panels — avoiding abrupt layout jumps.
- **Elevated Popovers (`.popover-in` + `--shadow-pop`):** Crisp micro-entrance for dropdown menus (`UniversalRefreshMenu`, mobile `More` sheet) with balanced elevation.
- **Breathing Telemetry Dot (`.live-dot`):** Subtle live pulse beside **Last Cloud Sync** in the Dashboard briefing strip whenever cloud ingestion is healthy.
- **Active Refresh Spin (`.spin`):** Smooth continuous icon rotation strictly while a manual data refresh or local crawl is running.
- **Zero-Flash Page Settle (`.page-transition-stage`):** Subtle `140ms` entrance starting at `opacity: 0.94` and `translateY(3px)` — never flashing to blank `opacity: 0`.
- **Collapsible Desktop Sidebar:** Smoothly collapses (`256px` → `78px` icon rail) and expands without horizontal overflow.
- **Animated Search Expansion:** Global topbar search expands gently on focus (`/` shortcut).
- **Zero-CLS Skeleton Loading (`LoadingSkeleton.tsx`):** Shimmer briefing strip, `8` KPI cards in `.kpi-grid-4`, and `6` tender cards match the live Dashboard grid geometry 1:1.
- **Subtle Animated KPI Counters (`useAnimatedNumber`):** Smooth `260ms` `easeOutCubic` count-up on load (instant snap when reduced motion is active).
- **Crawler Progress & Streaming Gemini Chat:** Smooth determinate/indeterminate progress tracks during PROMISe crawls and live token-by-token Gemini SSE streaming with `.streaming-cursor`.

## 3. Intentional Anti-Flicker Engineering Decisions

1. **Why Root `document.startViewTransition()` Is Intentionally Avoided:**
   [`runViewTransition`](../src/lib/motion.ts) executes route updates synchronously in a single frame rather than calling `document.startViewTransition()` on the root document. Because React updates asynchronously on `hashchange`, full-document View Transitions snapshot and tear down `backdrop-filter` glass layers in Chromium and Safari, causing visible white/blank flickering on every navigation click.
2. **Why `transform: scale()` Is Avoided on Glass (`backdrop-filter`) Elements:**
   Applying `transform: scale()` on press/hover to elements with `backdrop-filter` triggers compositor layer re-rasterization flashes in Chromium and WebKit. Tender LK uses subtle `translateY(0.5px)` press feedback plus crisp border/shadow transitions instead.

## 4. Accessibility & Performance Safeguards

- Honors both OS `@media (prefers-reduced-motion: reduce)` and the in-app **Reduced Motion** toggle (`data-reduced-motion="true"`), collapsing every CSS transition, shimmer, `.live-dot`, `.spin`, and `.smooth-expand` instantly while snapping `useAnimatedNumber` and `<SlidingTabs />` immediately.
- Zero JavaScript scroll listeners; all transitions run off-main-thread via CSS compositor properties to keep scrolling smooth on mid-range mobile devices.
