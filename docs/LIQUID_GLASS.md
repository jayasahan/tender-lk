# Enhanced Apple Liquid Glass Design Guide (v1.3)

Starting with **Tender LK v1.3.0**, **Apple Liquid Glass (Light, Enhanced)** is the default design system across the PWA, Android app, Windows installer, and macOS desktop app.

## Visual Direction

- **Ambient Illumination:** Cool silver-pearl canvas (`#EEF3FA` light / `#080C14` dark) softly illuminated by restrained sky-blue radial light fields — zero loud SaaS rainbow gradients or neon glow.
- **Layered Translucent Materials:** Pearl-frosted surfaces (`rgba(255,255,255,0.72–0.90)`), `backdrop-filter: saturate(200%) blur(24px)` cards, `32px` floating navigation chrome (pill topbar, floating rounded sidebar, floating bottom mobile dock), delicate inset specular rim borders, and soft multi-layer depth shadows.
- **Uncompromised Readability:** Primary text stays crisp `#14181F` (light) / `#F5F7FA` (dark) so deadlines, bid security amounts, reference numbers, and tender requirements remain effortless to scan.

## Glass Intensity Control (`#/appearance`)

Users can dial translucency and optical depth live in **Appearance & Themes**:

| Level | Card Backdrop | Chrome Backdrop | Best For |
| --- | --- | --- | --- |
| **Enhanced (Default)** | `saturate(200%) blur(24px)` | `saturate(215%) blur(32px)` | Full Liquid Glass aesthetic on modern phones & laptops |
| **Balanced** | `saturate(175%) blur(18px)` | `saturate(190%) blur(24px)` | Everyday balance of glass depth and crisp contrast |
| **Subtle** | `saturate(140%) blur(10px)` | `saturate(160%) blur(14px)` | Older devices or users preferring firmer opaque cards |

Enabling **Reduced Transparency** or **High Contrast Mode** disables `backdrop-filter` completely and enforces solid opaque surfaces (`#FFFFFF` / `#161B26`).

## Smart Default Migration

- **Fresh installs** start in **Apple Liquid Glass Light (Enhanced)**.
- **Existing v1.2 installs** that never explicitly chose a theme migrate smoothly to **Apple Liquid Glass Light (Enhanced)** while keeping density, font size, and accessibility preferences.
- **Intentionally selected themes** (e.g., Editorial Newspaper, Material 3, Minimal/Linear, Fluent 2, or explicitly chosen Swiss Brutalism) are preserved untouched.
- **Reset Appearance** restores **Apple Liquid Glass Light (Enhanced)**.

> **Disclosure:** Tender LK's Liquid Glass theme is a standards-compliant CSS web interpretation inspired by Apple's Human Interface Guidelines. It is not Apple's native SwiftUI/Metal Liquid Glass rendering engine.
