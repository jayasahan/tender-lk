# Tender LK v1.6.0 — Interaction Design & Subtle Gemini Glow

Tender LK v1.6.0 introduces a restrained, Google-inspired 4-color Gemini ambient glow primitive for AI actions alongside global motion controls that preserve WCAG 2.2 AA accessibility and 60fps performance across all six design systems.

## Implementation Files

- Reusable button primitive: `src/components/AiGlowButton.tsx`
- Shared CSS & guards: `src/styles/brand-motion.css` (imported via `src/styles/index.css`)
- Theme engine & pre-paint attributes: `src/lib/themeEngine.ts`, `public/theme-init.js`
- User controls: `src/pages/AppearanceSettingsPage.tsx` (Section 04: **Motion & AI Interaction Effects**)

## Gemini 4-Color Glow Tokens

| Token | Hex | Role |
| --- | --- | --- |
| `--gemini-blue` | `#4285F4` | Primary radial anchor & edge lead |
| `--gemini-red` | `#EA4335` | Warm transition stop & semantic error border |
| `--gemini-yellow` | `#FBBC05` | Mid-spectrum highlight stop |
| `--gemini-green` | `#34A853` | Cool-spectrum completion stop |

### Subtlety & Timing Budget

| Parameter | Value | Rationale |
| --- | --- | --- |
| Ambient halo opacity | `0.10–0.15` (default `0.13`, click peak `0.15`) | Keeps AI chrome calm and executive across Light and Dark modes |
| Ambient halo blur | `14px` (`--gemini-glow-blur`) | Soft optical diffusion without bleeding over adjacent controls |
| Hover entrance | `200ms ease-out` | Responsive pointer acknowledgment |
| Hover exit | `280ms ease-out` | Smooth ambient settle |
| Click pulse | `320ms` (`is-pulse`) | Brief illumination confirmation on activation |
| Processing edge cycle | `2.4s linear infinite` (`is-processing`) | Continuous travelling 4-color hairline border while AI streams |
| Error state | Static semantic red border (`is-error`) | Immediately halts processing animation and removes glow halo |

## Zero-Rerender Pointer Tracking

`AiGlowButton` tracks pointer coordinates inside `onPointerMove` by writing `--glow-x` and `--glow-y` directly onto the button's DOM `style` via a `ref`. No React state is updated during pointer movement, guaranteeing **0 React rerenders** on hover/pointer sweep.

The click illumination pulse (`320ms`) is likewise driven by toggling the `.is-pulse` class directly on the element ref.

## Shared `.ai-glow` & `.btn-ai` Inheritance

All existing `.btn-ai` buttons across Tender LK automatically inherit the subtle 4-color Gemini glow and state classes (`.is-processing`, `.is-pulse`, `.is-error`) whenever `data-ai-effects="true"`. New AI controls can use `<AiGlowButton variant="primary | subtle | sm" processing={...} error={...} />` for full pointer-tracking support.

## Accessibility & User Preference Guards

The `document.documentElement` attributes `data-interface-animations` and `data-ai-effects` are hydrated pre-paint in `public/theme-init.js` and kept synchronized by `applyAppearanceToDocument()` in `src/lib/themeEngine.ts`.

AI glow pseudo-elements and animations are **completely disabled** (`display: none`, `opacity: 0`, `animation: none`, `filter: none`) whenever any of the following are active:

- `data-ai-effects="false"` (**Appearance → AI interaction effects** off)
- `data-reduced-motion="true"` (**Appearance → Reduced Motion** on)
- `data-reduced-transparency="true"` (**Appearance → Reduced Transparency** on)
- `data-high-contrast="true"` (**Appearance → High Contrast Mode** on)
- `@media (prefers-reduced-motion: reduce)` (OS-level preference)

Interface transitions (page-settle, popovers, accordions, modals, toasts, and splash layers) are disabled when `data-interface-animations="false"`, `data-reduced-motion="true"`, or `@media (prefers-reduced-motion: reduce)`.

## Performance & CSP Compliance

- **Strict CSP**: Pure CSS custom properties and `::before`/`::after` pseudo-elements; no inline `<script>` or `eval()`.
- **Compositor discipline**: Hover/pulse states animate `opacity` on isolated pseudo-elements (`isolation: isolate`), avoiding `backdrop-filter` teardown or flicker on Apple Liquid Glass surfaces.
