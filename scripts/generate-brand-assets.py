#!/usr/bin/env python3
"""
Tender LK — Deterministic Brand Asset Generator ("The Folded T")

Generates all canonical raster icons, favicons, PWA icons, Open Graph social card,
Electron desktop icons, and Android adaptive mipmap icons directly from the exact
64x64 Folded T polygon geometry using Python 3 + Pillow with 4x supersampling.

Zero external native dependencies (no cairo, no rsvg, no imagemagick).
Usage:
    python3 scripts/generate-brand-assets.py
"""

from __future__ import annotations

import shutil
import struct
from io import BytesIO
from pathlib import Path
from typing import Iterable, Sequence

from PIL import Image, ImageDraw, ImageFilter, ImageFont

# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------
REPO_ROOT = Path(__file__).resolve().parent.parent
BRAND_SVG_DIR = REPO_ROOT / "brand" / "svg"
BRAND_RASTER_DIR = REPO_ROOT / "brand" / "raster"
PUBLIC_DIR = REPO_ROOT / "public"
PUBLIC_ICONS_DIR = PUBLIC_DIR / "icons"
DESKTOP_DIR = REPO_ROOT / "desktop"
ANDROID_RES_DIR = REPO_ROOT / "android" / "app" / "src" / "main" / "res"

# ---------------------------------------------------------------------------
# Brand Palette ("The Folded T")
# ---------------------------------------------------------------------------
MIDNIGHT_BLUE = (16, 42, 86, 255)      # #102A56
DEEP_CREASE = (11, 30, 61, 255)        # #0B1E3D
SAPPHIRE_BLUE = (52, 120, 246, 255)    # #3478F6
LIGHT_HIGHLIGHT = (135, 185, 255, 255) # #87B9FF
PEARL_WHITE = (247, 249, 252, 255)     # #F7F9FC
PEARL_TOP = (255, 255, 255, 255)       # #FFFFFF
PEARL_BOTTOM = (228, 238, 250, 255)    # #E4EEFA
GLASS_RIM = (200, 217, 240, 255)       # #C8D9F0
DARK_NEUTRAL = (16, 24, 40, 255)       # #101828
SLATE_SUBTITLE = (71, 84, 103, 255)    # #475467

# ---------------------------------------------------------------------------
# Canonical 64x64 Folded T Geometry (identical to brand/svg/folded-t-mark.svg)
# ---------------------------------------------------------------------------
MARK_FACETS: list[tuple[list[tuple[float, float]], tuple[int, int, int, int]]] = [
    # Vertical stem: primary Midnight Blue plane
    ([(25, 23), (34, 23), (34, 56), (25, 56)], MIDNIGHT_BLUE),
    # Vertical stem: lit Sapphire planar face
    ([(34, 23), (39, 23), (39, 56), (34, 56)], SAPPHIRE_BLUE),
    # Center-bar fold crease shadow
    ([(25, 23), (39, 23), (39, 27), (25, 30)], DEEP_CREASE),
    # Top horizontal bar: Sapphire main plane
    ([(9, 10), (42, 10), (42, 23), (9, 23)], SAPPHIRE_BLUE),
    # Flap cast shadow crease on top bar
    ([(42, 10), (42, 23), (38, 23)], DEEP_CREASE),
    # Top-right diagonal origami folded flap: Light Blue Highlight
    ([(42, 10), (55, 23), (42, 23)], LIGHT_HIGHLIGHT),
]

# Simplified high-contrast geometry for 16px / 32px favicons (brand/svg/folded-t-mark-small.svg)
SMALL_FACETS: list[tuple[list[tuple[float, float]], tuple[int, int, int, int]]] = [
    ([(24, 25), (40, 25), (40, 54), (24, 54)], MIDNIGHT_BLUE),
    ([(24, 25), (40, 25), (40, 29), (24, 32)], DEEP_CREASE),
    ([(11, 12), (40, 12), (40, 25), (11, 25)], SAPPHIRE_BLUE),
    ([(40, 12), (40, 25), (36, 25)], DEEP_CREASE),
    ([(40, 12), (53, 25), (40, 25)], LIGHT_HIGHLIGHT),
]

RASTER_SIZES = [16, 32, 48, 64, 128, 180, 192, 256, 512, 1024]

ANDROID_DENSITIES = {
    "mdpi": (48, 108),
    "hdpi": (72, 162),
    "xhdpi": (96, 216),
    "xxhdpi": (144, 324),
    "xxxhdpi": (192, 432),
}


def _lerp_color(
    c1: tuple[int, int, int, int],
    c2: tuple[int, int, int, int],
    t: float,
) -> tuple[int, int, int, int]:
    t = max(0.0, min(1.0, t))
    return (
        int(round(c1[0] + (c2[0] - c1[0]) * t)),
        int(round(c1[1] + (c2[1] - c1[1]) * t)),
        int(round(c1[2] + (c2[2] - c1[2]) * t)),
        int(round(c1[3] + (c2[3] - c1[3]) * t)),
    )


def _draw_facets(
    draw: ImageDraw.ImageDraw,
    facets: Sequence[tuple[list[tuple[float, float]], tuple[int, int, int, int]]],
    canvas_size: int,
    scale: float = 1.0,
    offset_x: float = 0.0,
    offset_y: float = 0.0,
) -> None:
    """Draw 64x64 viewBox polygons scaled onto a square canvas."""
    unit = (canvas_size / 64.0) * scale
    ox = offset_x * canvas_size
    oy = offset_y * canvas_size
    for points, color in facets:
        transformed = [(ox + x * unit, oy + y * unit) for x, y in points]
        draw.polygon(transformed, fill=color)


def _create_pearl_gradient(width: int, height: int) -> Image.Image:
    """Create a subtle Liquid Glass diagonal pearl-frosted gradient."""
    img = Image.new("RGBA", (width, height), PEARL_WHITE)
    draw = ImageDraw.Draw(img)
    for y in range(height):
        t = y / max(1, height - 1)
        if t < 0.52:
            color = _lerp_color(PEARL_TOP, PEARL_WHITE, t / 0.52)
        else:
            color = _lerp_color(PEARL_WHITE, PEARL_BOTTOM, (t - 0.52) / 0.48)
        draw.line([(0, y), (width, y)], fill=color)
    return img


def render_transparent_symbol(size: int, padding_ratio: float = 0.0) -> Image.Image:
    """Render the canonical Folded T symbol on a transparent background (4x supersampled)."""
    ss = 4 if size <= 512 else 2
    hi = size * ss
    img = Image.new("RGBA", (hi, hi), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    facets = SMALL_FACETS if size <= 32 else MARK_FACETS
    scale = 1.0 - (2.0 * padding_ratio)
    offset = padding_ratio
    _draw_facets(draw, facets, hi, scale=scale, offset_x=offset, offset_y=offset)

    return img.resize((size, size), Image.Resampling.LANCZOS)


def render_glass_icon(
    size: int,
    rounded: bool = True,
    circular: bool = False,
    safe_zone_scale: float = 0.80,
) -> Image.Image:
    """
    Render the Liquid Glass pearl-frosted app icon with 4x supersampling.
    - rounded=True, circular=False: squircle app icon (standard PWA, desktop, brand)
    - rounded=False, circular=False: full-bleed square (Apple touch icon, maskable icon)
    - circular=True: circular launcher icon (Android ic_launcher_round)
    """
    ss = 4 if size <= 512 else 2
    hi = size * ss

    base = _create_pearl_gradient(hi, hi)

    # Top specular frost sheen
    sheen = Image.new("RGBA", (hi, hi), (0, 0, 0, 0))
    sheen_draw = ImageDraw.Draw(sheen)
    sheen_draw.ellipse(
        [int(-hi * 0.15), int(-hi * 0.42), int(hi * 1.15), int(hi * 0.48)],
        fill=(255, 255, 255, 115),
    )
    base = Image.alpha_composite(base, sheen)

    # Soft elevation shadow under the Folded T mark (skipped at 16px for crispness)
    facets = SMALL_FACETS if size <= 32 else MARK_FACETS
    offset_x = (1.0 - safe_zone_scale) / 2.0
    offset_y = (1.0 - safe_zone_scale) / 2.0 - (0.012 * safe_zone_scale)

    if size >= 48:
        shadow_layer = Image.new("RGBA", (hi, hi), (0, 0, 0, 0))
        shadow_draw = ImageDraw.Draw(shadow_layer)
        shadow_facets = [(pts, (16, 42, 86, 46)) for pts, _ in facets]
        _draw_facets(
            shadow_draw,
            shadow_facets,
            hi,
            scale=safe_zone_scale,
            offset_x=offset_x,
            offset_y=offset_y + 0.025,
        )
        blur_radius = max(1.0, hi * 0.022)
        shadow_layer = shadow_layer.filter(ImageFilter.GaussianBlur(radius=blur_radius))
        base = Image.alpha_composite(base, shadow_layer)

    # Draw crisp Folded T mark
    mark_layer = Image.new("RGBA", (hi, hi), (0, 0, 0, 0))
    mark_draw = ImageDraw.Draw(mark_layer)
    _draw_facets(
        mark_draw,
        facets,
        hi,
        scale=safe_zone_scale,
        offset_x=offset_x,
        offset_y=offset_y,
    )
    base = Image.alpha_composite(base, mark_layer)

    # Apply shape mask + glass rim stroke
    if circular:
        mask = Image.new("L", (hi, hi), 0)
        mask_draw = ImageDraw.Draw(mask)
        inset = max(1, int(round(hi * 0.02)))
        mask_draw.ellipse([inset, inset, hi - inset, hi - inset], fill=255)

        out = Image.new("RGBA", (hi, hi), (0, 0, 0, 0))
        out.paste(base, (0, 0), mask)

        rim_draw = ImageDraw.Draw(out)
        rim_width = max(1, int(round(hi * 0.018)))
        rim_draw.ellipse(
            [inset, inset, hi - inset, hi - inset],
            outline=GLASS_RIM,
            width=rim_width,
        )
        return out.resize((size, size), Image.Resampling.LANCZOS)

    if rounded:
        mask = Image.new("L", (hi, hi), 0)
        mask_draw = ImageDraw.Draw(mask)
        inset = max(1, int(round(hi * 0.025)))
        radius = int(round(hi * 0.225))
        mask_draw.rounded_rectangle(
            [inset, inset, hi - inset, hi - inset],
            radius=radius,
            fill=255,
        )

        out = Image.new("RGBA", (hi, hi), (0, 0, 0, 0))
        out.paste(base, (0, 0), mask)

        rim_draw = ImageDraw.Draw(out)
        rim_width = max(1, int(round(hi * 0.020)))
        rim_draw.rounded_rectangle(
            [inset, inset, hi - inset, hi - inset],
            radius=radius,
            outline=GLASS_RIM,
            width=rim_width,
        )
        return out.resize((size, size), Image.Resampling.LANCZOS)

    # Full-bleed square (e.g., Apple Touch Icon / Maskable Icon)
    return base.resize((size, size), Image.Resampling.LANCZOS)


def save_multi_size_ico(target_path: Path, sizes: Iterable[int]) -> None:
    """
    Write a standards-compliant multi-resolution ICO file with PNG-encoded frames
    so every size uses its optimal 4x supersampled Folded T geometry.
    """
    frames: list[tuple[int, bytes]] = []
    for sz in sizes:
        im = render_glass_icon(sz, rounded=True, safe_zone_scale=0.82 if sz <= 32 else 0.80)
        buf = BytesIO()
        im.save(buf, format="PNG", optimize=True)
        frames.append((sz, buf.getvalue()))

    count = len(frames)
    header = struct.pack("<HHH", 0, 1, count)
    offset = 6 + (16 * count)
    entries = bytearray()
    payload = bytearray()

    for sz, png_bytes in frames:
        w_byte = 0 if sz >= 256 else sz
        h_byte = 0 if sz >= 256 else sz
        entries.extend(
            struct.pack(
                "<BBBBHHII",
                w_byte,
                h_byte,
                0,
                0,
                1,
                32,
                len(png_bytes),
                offset,
            )
        )
        payload.extend(png_bytes)
        offset += len(png_bytes)

    target_path.parent.mkdir(parents=True, exist_ok=True)
    target_path.write_bytes(header + bytes(entries) + bytes(payload))


def _load_font(bold: bool, size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = (
        [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/truetype/freefont/FreeSansBold.ttf",
        ]
        if bold
        else [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/truetype/freefont/FreeSans.ttf",
        ]
    )
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size=size)
    return ImageFont.load_default()


def render_og_preview() -> Image.Image:
    """Render a clean 1200x630 Open Graph share preview card for Tender LK."""
    w, h = 1200, 630
    img = _create_pearl_gradient(w, h)
    draw = ImageDraw.Draw(img)

    # Subtle architectural grid accents
    accent_bar_color = SAPPHIRE_BLUE
    draw.rectangle([0, 0, w, 8], fill=MIDNIGHT_BLUE)
    draw.rectangle([0, 0, 380, 8], fill=accent_bar_color)
    draw.rectangle([380, 0, 440, 8], fill=LIGHT_HIGHLIGHT)

    # Soft decorative geometric plane in top-right corner
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)
    odraw.polygon([(920, 0), (1200, 0), (1200, 280)], fill=(135, 185, 255, 42))
    odraw.polygon([(1040, 0), (1200, 0), (1200, 160)], fill=(52, 120, 246, 30))
    img = Image.alpha_composite(img, overlay)
    draw = ImageDraw.Draw(img)

    # Liquid Glass App Icon badge on the left
    icon_size = 216
    icon = render_glass_icon(icon_size, rounded=True, safe_zone_scale=0.80)
    icon_x, icon_y = 96, (h - icon_size) // 2 - 14
    img.alpha_composite(icon, (icon_x, icon_y))

    # Typography
    title_font = _load_font(bold=True, size=82)
    subtitle_font = _load_font(bold=True, size=28)
    desc_font = _load_font(bold=False, size=24)
    pill_font = _load_font(bold=True, size=19)

    text_x = icon_x + icon_size + 56
    title_y = 186

    # "Tender " in Midnight Blue + "LK" in Sapphire Blue
    draw.text((text_x, title_y), "Tender ", font=title_font, fill=MIDNIGHT_BLUE)
    tender_w = draw.textlength("Tender ", font=title_font)
    draw.text((text_x + tender_w, title_y), "LK", font=title_font, fill=SAPPHIRE_BLUE)

    # Subtitle
    draw.text(
        (text_x, title_y + 104),
        "Sri Lanka Procurement Intelligence",
        font=subtitle_font,
        fill=MIDNIGHT_BLUE,
    )

    # Description (two clean lines within safe margin)
    draw.text(
        (text_x, title_y + 150),
        "Official public tenders, AI-grounded briefs,",
        font=desc_font,
        fill=SLATE_SUBTITLE,
    )
    draw.text(
        (text_x, title_y + 182),
        "deadline countdowns & offline-first workspace.",
        font=desc_font,
        fill=SLATE_SUBTITLE,
    )

    # Feature pills
    pills = ["Official Portals", "AI Grounded Briefs", "Offline-First PWA"]
    px = text_x
    py = title_y + 236
    for label in pills:
        tw = draw.textlength(label, font=pill_font)
        pw = int(tw + 34)
        ph = 40
        draw.rounded_rectangle(
            [px, py, px + pw, py + ph],
            radius=20,
            fill=(255, 255, 255, 235),
            outline=GLASS_RIM,
            width=2,
        )
        draw.text((px + 17, py + 9), label, font=pill_font, fill=MIDNIGHT_BLUE)
        px += pw + 14

    return img.convert("RGB")


def main() -> None:
    BRAND_RASTER_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_ICONS_DIR.mkdir(parents=True, exist_ok=True)
    DESKTOP_DIR.mkdir(parents=True, exist_ok=True)

    generated: list[Path] = []

    # 1. Canonical raster suite under brand/raster/
    for sz in RASTER_SIZES:
        icon_path = BRAND_RASTER_DIR / f"folded-t-icon-{sz}.png"
        render_glass_icon(sz, rounded=True, safe_zone_scale=0.80).save(
            icon_path, format="PNG", optimize=True
        )
        generated.append(icon_path)

        sym_path = BRAND_RASTER_DIR / f"folded-t-transparent-{sz}.png"
        render_transparent_symbol(sz).save(sym_path, format="PNG", optimize=True)
        generated.append(sym_path)

    # 2. Public favicon.svg & favicon.ico
    favicon_svg_src = BRAND_SVG_DIR / "folded-t-mark-small.svg"
    favicon_svg_dst = PUBLIC_DIR / "favicon.svg"
    shutil.copyfile(favicon_svg_src, favicon_svg_dst)
    generated.append(favicon_svg_dst)

    favicon_ico = PUBLIC_DIR / "favicon.ico"
    save_multi_size_ico(favicon_ico, sizes=[16, 32, 48])
    generated.append(favicon_ico)

    # 3. Public PWA & social icons
    apple_touch = PUBLIC_ICONS_DIR / "apple-touch-icon.png"
    render_glass_icon(180, rounded=False, safe_zone_scale=0.76).save(
        apple_touch, format="PNG", optimize=True
    )
    generated.append(apple_touch)

    for sz in (192, 512, 1024):
        out_path = PUBLIC_ICONS_DIR / f"icon-{sz}.png"
        render_glass_icon(sz, rounded=True, safe_zone_scale=0.80).save(
            out_path, format="PNG", optimize=True
        )
        generated.append(out_path)

    maskable_512 = PUBLIC_ICONS_DIR / "icon-maskable-512.png"
    # Maskable safe zone: inner 64% keeps the Folded T safely inside circular/squircle/teardrop masks
    render_glass_icon(512, rounded=False, safe_zone_scale=0.62).save(
        maskable_512, format="PNG", optimize=True
    )
    generated.append(maskable_512)

    og_preview = PUBLIC_ICONS_DIR / "og-preview.png"
    render_og_preview().save(og_preview, format="PNG", optimize=True)
    generated.append(og_preview)

    # 4. Electron Desktop icons
    desktop_png = DESKTOP_DIR / "icon.png"
    render_glass_icon(512, rounded=True, safe_zone_scale=0.80).save(
        desktop_png, format="PNG", optimize=True
    )
    generated.append(desktop_png)

    desktop_ico = DESKTOP_DIR / "icon.ico"
    save_multi_size_ico(desktop_ico, sizes=[16, 32, 48, 64, 128, 256])
    generated.append(desktop_ico)

    # 5. Android mipmap launcher icons (only if mipmap folders exist)
    for density, (launcher_sz, fg_sz) in ANDROID_DENSITIES.items():
        mipmap_dir = ANDROID_RES_DIR / f"mipmap-{density}"
        if not mipmap_dir.is_dir():
            continue

        ic_launcher = mipmap_dir / "ic_launcher.png"
        render_glass_icon(launcher_sz, rounded=True, safe_zone_scale=0.78).save(
            ic_launcher, format="PNG", optimize=True
        )
        generated.append(ic_launcher)

        ic_round = mipmap_dir / "ic_launcher_round.png"
        render_glass_icon(launcher_sz, rounded=False, circular=True, safe_zone_scale=0.72).save(
            ic_round, format="PNG", optimize=True
        )
        generated.append(ic_round)

        ic_fg = mipmap_dir / "ic_launcher_foreground.png"
        # Android adaptive foreground: 108dp canvas with 66dp inner safe zone (~20% padding per side)
        render_transparent_symbol(fg_sz, padding_ratio=0.22).save(
            ic_fg, format="PNG", optimize=True
        )
        generated.append(ic_fg)

    print(f"Generated {len(generated)} Tender LK Folded T brand assets successfully.")
    for p in generated:
        rel = p.relative_to(REPO_ROOT)
        print(f"  - {rel} ({p.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
