#!/usr/bin/env python3
"""Draws the app icon, splash and notification icon: the "opening in the fog" mark
in the Moos palette. Needs Pillow:  python3 scripts/make-assets.py
The colours are the tokens from src/theme/colors.ts (light and dark)."""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "assets"
DEEP = (0x1F, 0x3A, 0x2B)       # accentDeep (light)
ON_DEEP = (0xF1, 0xEF, 0xE7)    # onDeep (light)
ACCENT = (0x3F, 0x6B, 0x4F)     # accent (light)
ACCENT_DARK = (0x86, 0xB8, 0x98)  # accent (dark)
SS = 4  # supersampling for smooth edges


def mark(size, color, corners_only, edge_alpha=0.42):
    """Mark on a transparent square. 3x3 cells with an open middle, or the four corners."""
    s = size * SS
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if corners_only:
        c = s * 18 / 48
        r = s * 5 / 48
        for x, y in ((0, 0), (s - c, 0), (0, s - c), (s - c, s - c)):
            d.rounded_rectangle([x, y, x + c, y + c], r, fill=color + (255,))
    else:
        cell, gap, r = s * 13 / 48, s * 4.5 / 48, s * 4 / 48
        for row in range(3):
            for col in range(3):
                if row == 1 and col == 1:
                    continue
                edge = (row + col) % 2 == 1
                x, y = col * (cell + gap), row * (cell + gap)
                a = int(255 * (edge_alpha if edge else 1))
                d.rounded_rectangle([x, y, x + cell, y + cell], r, fill=color + (a,))
    return im.resize((size, size), Image.LANCZOS)


def on_canvas(size, bg, m, fraction):
    base = Image.new("RGBA", (size, size), bg)
    mm = m.resize((int(size * fraction),) * 2, Image.LANCZOS)
    off = (size - mm.width) // 2
    base.alpha_composite(mm, (off, off))
    return base


def main():
    N = 1024
    # iOS icon: full-bleed square (the system rounds it). The eight cells around the open middle.
    on_canvas(N, DEEP + (255,), mark(N, ON_DEEP, False, 0.5), 0.64).convert("RGB").save(OUT / "icon.png")
    # Android adaptive: background colour, foreground inside the 66 percent safe zone, mono for themed icons.
    Image.new("RGBA", (N, N), DEEP + (255,)).save(OUT / "android-icon-background.png")
    on_canvas(N, (0, 0, 0, 0), mark(N, ON_DEEP, False, 0.5), 0.46).save(OUT / "android-icon-foreground.png")
    on_canvas(N, (0, 0, 0, 0), mark(N, (255, 255, 255), False, 0.6), 0.46).save(OUT / "android-icon-monochrome.png")
    # Splash: the full mark, light and dark variants on the app background.
    on_canvas(N, (0, 0, 0, 0), mark(N, ACCENT, False), 0.62).save(OUT / "splash-icon.png")
    on_canvas(N, (0, 0, 0, 0), mark(N, ACCENT_DARK, False), 0.62).save(OUT / "splash-icon-dark.png")
    # Android status bar icon: white shape on transparent, the four corners.
    on_canvas(96, (0, 0, 0, 0), mark(96, (255, 255, 255), True), 0.8).save(OUT / "notification-icon.png")


if __name__ == "__main__":
    main()
