# UX Fluidity & Motion Architecture (`src/styles/motion.css`, `src/lib/motion.ts`)

Tender LK v1.3 introduces native-feeling fluidity across every view using zero external animation libraries and strictly GPU-composited `transform` and `opacity` primitives.

## Key Motion & Interaction Capabilities

- **View Transitions API (`runViewTransition`):** Smooth cross-fade/slide transitions during route navigation in supporting Chromium/Safari browsers, falling back instantaneously when unsupported or when reduced motion is active — never delaying navigation.
- **Spring Physics (`cubic-bezier(0.22, 1, 0.36, 1)`):** Tactile button press scale (`0.97`), lifted card hover transitions, smooth modal pops on desktop, and slide-up bottom sheets on mobile (`<= 640px`).
- **Collapsible Desktop Sidebar:** Smoothly collapses (`256px` → `78px` icon rail) and expands without layout shift.
- **Animated Search Expansion:** Global topbar search subtly expands on focus (`/` keyboard shortcut).
- **Skeleton Loading (`LoadingSkeleton.tsx`):** Shimmer KPI and tender cards replace plain loading text during initial dataset hydration.
- **Subtle Animated KPI Counters (`useAnimatedNumber`):** Smooth 320ms `easeOutCubic` count-up on load (instant when reduced motion is active).
- **Crawler Progress Visualization:** Smooth determinate/indeterminate progress track during active PROMISe crawls.
- **Live Streaming Gemini Chat:** Streams responses token-by-token via official Gemini SSE (`streamGenerateContent?alt=sse`) with an unobtrusive blinking cursor.

## Accessibility & Performance Safeguards

- Honors both OS `prefers-reduced-motion: reduce` and the in-app **Reduced Motion** toggle (`data-reduced-motion="true"`), collapsing every transition and shimmer animation instantly.
- Zero JavaScript scroll listeners; all transitions run off-main-thread via CSS compositor properties to keep scrolling silky smooth on mid-range phones.
