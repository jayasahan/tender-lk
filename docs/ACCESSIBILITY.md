# Accessibility Conformance & Audit (WCAG 2.2 AA — v1.5+)

Tender LK is designed and tested against **WCAG 2.2 Level AA** across all six selectable design systems in both light and dark modes.

> See also [`UI_UX_GUIDELINES.md`](./UI_UX_GUIDELINES.md) for component-level accessibility checklists.

## 1. Keyboard Navigation, Landmarks & Interactive Semantics

- **Skip Navigation:** Pressing `Tab` on load reveals a high-contrast **Skip to content** link targeting `#main-content`.
- **Global Shortcuts:**
  - `/` (outside form inputs) focuses the topbar procurement search input immediately.
  - `⌘K` / `Ctrl+K` opens the **Command Palette** (`role="dialog"`, `aria-modal="true"`), supporting keyboard up/down navigation, `Enter` selection, `Escape` dismissal, and clean focus management.
- **Semantic Landmarks:** Uses `<aside aria-label="Primary navigation">`, `<header>`, `<main id="main-content">`, and `<nav aria-label="Mobile navigation">` with `aria-current="page"` on active destinations.
- **Accessible `<SlidingTabs />` Navigation:** Uses `role="tablist"` and `role="tab"` with `aria-selected` and roving `ArrowLeft` / `ArrowRight` / `Home` / `End` keyboard support across view toggles and contextual sub-nav strips.
- **Accessible `TenderCard` Headings:** Every tender card title renders a native `<button type="button" className="tender-title-btn">` inside `<h3 className="tender-title">`, preserving heading landmark hierarchy for screen readers while making every card title fully keyboard-focusable and activatable via `Enter` / `Space`. Save and Compare icon actions expose `aria-label` and `aria-pressed`.
- **Visible Focus Rings:** Every interactive control (`button`, `a`, `input`, `select`, `textarea`, `summary`, `[tabindex]`) renders a `2.5px solid var(--brand)` outline with `2px` offset on `:focus-visible`.

## 2. Color Contrast & High Contrast Mode

- All 6 themes (default **Apple Liquid Glass Light Enhanced** through **Editorial Newspaper**) enforce WCAG AA body text (`>= 4.5:1`) and large display/UI component (`>= 3:1`) contrast ratios in both Light and Dark modes.
- Semantic status badges (`Active`, `Closing Soon`, `Amended`, `Unsupported`, `Connection Failure`) combine distinct text labels and icons with status colors — never relying on color alone.
- **High Contrast Mode** (`data-high-contrast="true"`) overrides surfaces to `#FFFFFF`/`#000000` with `#000000`/`#FFFFFF` text and `2px` borders across every theme.

## 3. Motion, Transparency & Scaling

- **Reduced Motion:** Honors both the OS `prefers-reduced-motion: reduce` media query and the in-app **Reduced Motion** switch (`data-reduced-motion="true"`), collapsing transitions, `.smooth-expand`, `.live-dot`, `.spin`, shimmer skeletons, `useAnimatedNumber`, and `<SlidingTabs />` glides instantly.
- **Reduced Transparency:** Honors both OS `prefers-reduced-transparency: reduce` and the in-app **Reduced Transparency** switch, replacing Liquid Glass and Fluent Mica `backdrop-filter` chrome with solid opaque surfaces.
- **Typography Scaling:** Supports `Small` (`14px`), `Default` (`15px`), and `Large` (`16.5px`) base type scales without breaking responsive grids or causing horizontal scrolling.

## 4. Mobile Touch & Viewport Ergonomics

- **Floating `4 + More` Mobile Dock (`<= 860px`):** Four high-frequency destinations plus a `More` overflow drawer keep mobile navigation uncluttered while guaranteeing `48px` minimum tap target height (`>= 44px` across primary mobile controls).
- **Card-Stacked Responsive Tables (`.data-table.responsive-cards`):** On narrow viewports (`<= 760px`), procurement tables restack into labeled cards (`data-label`) so users never struggle with clipped horizontal tables.
- **Safe-Area Insets:** `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)` prevent clipping on notched phones and gesture bars.
- **Zero Horizontal Overflow:** Verified `scrollWidth <= clientWidth` across `390×844` (mobile), `820×1180` (tablet), and `1440×900` (desktop).


## v1.6.0 Update
- **Brand & UX:** Official Folded T identity ([BRAND_GUIDELINES.md](BRAND_GUIDELINES.md)), animated paper-fold cold splash ([SPLASH_SCREEN.md](SPLASH_SCREEN.md)), subtle 4-color Gemini glow ([INTERACTION_DESIGN.md](INTERACTION_DESIGN.md)), and Vessa-inspired fluid shell ([UI_UX_GUIDELINES.md](UI_UX_GUIDELINES.md)).
- **Procurement Intelligence & Productivity:** Multilingual EN/SI/TA deadline extraction with provenance ([DEADLINE_EXTRACTION.md](DEADLINE_EXTRACTION.md)), Extraction Review Queue (`#/review`, [DOCUMENT_REVIEW.md](DOCUMENT_REVIEW.md)), Personal Tender Inbox (`#/inbox`, [TENDER_INBOX.md](TENDER_INBOX.md)), Unified Workspace & Quote Matrix ([TENDER_WORKSPACE.md](TENDER_WORKSPACE.md)), 5-format privacy-first briefs ([SHARING_AND_BRIEFS.md](SHARING_AND_BRIEFS.md)), local explainable personalization ([PERSONALIZATION.md](PERSONALIZATION.md)), and Gemini Concise/Detailed modes with cancellation ([AI_QUALITY.md](AI_QUALITY.md)).
- **Quality & Performance:** 12 lazy-loaded route chunks keeping initial JS at ~182.3 kB gzip (`<= 196 kB` budget), 117 passing automated tests across 23 files, zero additional recurring infrastructure cost ($0).
