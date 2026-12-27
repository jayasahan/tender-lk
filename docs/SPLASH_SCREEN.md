# Tender LK v1.6.0 — Animated Folded T Launch Splash Screen

The Tender LK launch splash screen presents a fast, GPU-composited **Folded T** paper-fold sequence during cold sessions while guaranteeing zero blocking on deep links, repeat navigations, reduced-motion environments, or runtime errors.

## Implementation Files

- Component & guard: `src/components/SplashScreen.tsx`
- Styles & keyframes: `src/styles/brand-motion.css`
- Settings & persistence: `src/lib/themeEngine.ts`, `public/theme-init.js`, `src/pages/AppearanceSettingsPage.tsx`

## Launch Sequence Timeline (0–1200ms)

| Phase | Window | Visual Choreography | Tokens / Colors |
| --- | --- | --- | --- |
| **1. Canvas & Paper Sheet** | `0–200ms` | Full-viewport pearl-white (light) or deep-slate (dark) backdrop with a translucent paper sheet fading and settling into place. | Light `#F7F9FC`, Dark `#080C14` |
| **2. Multi-Layer Paper Fold** | `200–650ms` | Three independent geometric SVG layers fold along vertical and diagonal creases to assemble the **Folded T** silhouette (`lk-fold-stem`, `lk-fold-bar`, `lk-fold-wing`). | Deep Navy `#102A56`, Cobalt `#3478F6`, Sky `#87B9FF` |
| **3. Specular Highlight Sweep** | `650–900ms` | Once assembled, a subtle diagonal specular sheen sweeps across the clipped Folded T silhouette (`lk-specular-sweep`). | Clipped SVG `<linearGradient>` |
| **4. Dashboard Handoff** | `900–1200ms` | When `ready === true` and the 900ms sequence completes, the overlay smoothly fades and translates out (`is-exiting`, `300ms`). | `opacity` + `translate3d` |

## Skip, Session & Failsafe Rules

`shouldShowColdSplash({ animatedSplash, reducedMotion, hash })` is a pure, unit-testable guard that returns `false` (immediately bypassing the splash) whenever any of the following conditions hold:

1. **User preference disabled**: `animatedSplash === false` (controlled via **Appearance → Motion & AI Interaction Effects → Animated launch screen**).
2. **In-app Reduced Motion**: `reducedMotion === true`.
3. **OS Reduced Motion**: `window.matchMedia('(prefers-reduced-motion: reduce)').matches === true`.
4. **Already shown this session**: `sessionStorage.getItem('tender-lk-splash-seen') === '1'`. The flag is written immediately on launch so tab switches, hash route changes, and Service Worker updates never replay the splash.
5. **Direct deep links**: Any share or tender detail route matching `#/share/...` or `#/tender/...` bypasses the splash for instant content display.

### Hard Failsafe & Immediate Dismissal

- **1450ms hard failsafe**: A non-blocking timer guarantees the splash unmounts and fires `onFinish` no later than `1450ms` after mount, even if application readiness stalls or an upstream fetch fails.
- **User dismissal**: Clicking anywhere on the splash overlay or pressing `Escape` dismisses it immediately.

## Performance & CSP Budget

- **Compositor-only properties**: All keyframes animate `transform` and `opacity` exclusively — zero layout thrash, zero paint-heavy `box-shadow` animations, and zero JavaScript animation loops (`requestAnimationFrame`).
- **Strict CSP**: Zero inline `<script>` tags and zero `eval()`. Pre-paint theme attributes are hydrated by `public/theme-init.js` (`script-src 'self'`).
