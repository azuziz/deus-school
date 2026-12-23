#!/usr/bin/env python3
"""Draws the Home Screen icons and the iPhone launch pictures of DEUS Lernen from the DEUS mark
(assets/favicon.svg, the same shapes as apk/tools/make_icons.py). Needs Pillow. Run it after a change here:

    python3 tools/make_app_icons.py

It writes
  app/icons/icon-192.png, icon-512.png   the mark on its rounded square (manifest, "any")
  app/icons/maskable-512.png             the same edge to edge, the phone cuts the corners (manifest, "maskable")
  app/icons/apple-touch-icon.png         180 px, edge to edge and opaque: iOS rounds the corners itself
  app/icons/start/<w>x<h>[-dark].png     the picture an iPhone shows while the app starts, one per screen size
  tools/preview_icons/                   the icons again with a violet dot, for the teacher's preview
                                         (publish_app_next.sh puts them into app-next/icons/)
and the <link> lines of the launch pictures into app/index.html, between the two «launch pictures» comments.

An iPhone shows a launch picture only when it fits the screen to the pixel, otherwise an empty page. New iPhone:
add its size to PHONES and run this again (the install guide draws one itself for a size that is missing here)."""

import re
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ICONS = ROOT / "app/icons"
START = ICONS / "start"
PREVIEW = ROOT / "tools/preview_icons"
INDEX = ROOT / "app/index.html"

INK, CREAM, RED, GOLD, VIOLET = "#16181d", "#f6f3ec", "#c8352c", "#e3a414", "#7c3aed"
BARS = ((8, CREAM), (14, RED), (20, GOLD))   # y of each bar in the 32-unit mark; x 7..25, height 4.5, radius 2
PAGE = {"light": "#f6f3ec", "dark": "#121317"}   # --bg in app/app.css
SS = 4   # drawn this much bigger, then made smaller: smooth edges

# width x height in points, pixels per point, and the height of the status bar (the app starts below it)
PHONES = (
    (375, 667, 2, 20),   # SE (2020, 2022), 8, 7, 6s
    (414, 736, 3, 20),   # 8 Plus, 7 Plus
    (375, 812, 3, 50),   # X, XS, 11 Pro, 12 mini, 13 mini
    (414, 896, 2, 48),   # XR, 11
    (414, 896, 3, 44),   # XS Max, 11 Pro Max
    (390, 844, 3, 47),   # 12, 13, 14, 16e, 17e
    (428, 926, 3, 47),   # 12 Pro Max, 13 Pro Max, 14 Plus
    (393, 852, 3, 59),   # 14 Pro, 15, 15 Pro, 16
    (430, 932, 3, 59),   # 14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus
    (402, 874, 3, 62),   # 16 Pro, 17, 17 Pro
    (420, 912, 3, 68),   # Air
    (440, 956, 3, 62),   # 16 Pro Max, 17 Pro Max, 18 Pro Max
)
MARK = 64   # points: as big as the breathing mark of the app's own start screen (.boot-mark)


def mark(size: int, corners: bool = True, badge: bool = False) -> Image.Image:
    big = size * SS
    image = Image.new("RGBA", (big, big), (0, 0, 0, 0) if corners else INK)
    draw = ImageDraw.Draw(image)
    unit = big / 32
    if corners:
        draw.rounded_rectangle((0, 0, big - 1, big - 1), radius=7 * unit, fill=INK)
    for y, colour in BARS:
        draw.rounded_rectangle((7 * unit, y * unit, 25 * unit, (y + 4.5) * unit), radius=2 * unit, fill=colour)
    if badge:   # the preview: a violet dot on the end of the gold bar
        x, y, r = 24 * unit, 22.4 * unit, 4 * unit
        draw.ellipse((x - r - unit, y - r - unit, x + r + unit, y + r + unit), fill=INK)
        draw.ellipse((x - r, y - r, x + r, y + r), fill=VIOLET)
    return image.resize((size, size), Image.LANCZOS)


def save(image: Image.Image, path: Path, colours: int = 0) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if colours:
        image = image.convert("RGB").quantize(colours, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    image.save(path, optimize=True)


def icons(folder: Path, badge: bool = False) -> None:
    save(mark(192, badge=badge), folder / "icon-192.png")
    save(mark(512, badge=badge), folder / "icon-512.png")
    save(mark(512, corners=False, badge=badge), folder / "maskable-512.png", 64)
    save(mark(180, corners=False, badge=badge), folder / "apple-touch-icon.png", 64)


def launch(width: int, height: int, scale: int, bar: int, theme: str) -> str:
    """The page's own colour and the mark where the app's start screen shows it a moment later."""
    canvas = Image.new("RGB", (width * scale, height * scale), PAGE[theme])
    side = MARK * scale
    # .boot stands in the middle of what is left under the header (52 pt), lifted by its 12vh of padding
    page = height - bar
    top = bar + 52 + (page - 52 - MARK - 0.12 * page - 22) / 2
    x, y = (width * scale - side) // 2, round(top * scale)
    if theme == "dark":   # the thin light edge the mark has on the dark page
        ring = Image.new("L", (side * SS, side * SS), 0)
        pen = ImageDraw.Draw(ring)
        pen.rounded_rectangle((0, 0, side * SS - 1, side * SS - 1), radius=side * SS * 7 / 32, outline=255, width=scale * SS)
        plain = mark(side)
        light = Image.new("RGBA", (side, side), (255, 255, 255, 0))
        light.putalpha(ring.resize((side, side), Image.LANCZOS).point(lambda a: a // 10))
        icon = Image.alpha_composite(plain, light)
    else:
        icon = mark(side)
    canvas.paste(icon, (x, y), icon)
    name = f"{width * scale}x{height * scale}{'-dark' if theme == 'dark' else ''}.png"
    save(canvas, START / name, 48)
    return name


def main() -> None:
    icons(ICONS)
    icons(PREVIEW, badge=True)
    for old in START.glob("*.png"):
        old.unlink()
    lines = []
    for width, height, scale, bar in PHONES:
        for theme in ("light", "dark"):
            name = launch(width, height, scale, bar, theme)
            lines.append(f'<link rel="apple-touch-startup-image" href="icons/start/{name}" media="(device-width: {width}px) and '
                         f'(device-height: {height}px) and (-webkit-device-pixel-ratio: {scale}) and (orientation: portrait) and '
                         f'(prefers-color-scheme: {theme})">')
    text = INDEX.read_text(encoding="utf-8")
    block = re.compile(r"(<!-- launch pictures[^>]*-->\n).*?(<!-- /launch pictures -->)", re.S)
    if not block.search(text):
        raise SystemExit("app/index.html: the «launch pictures» comments are missing")
    INDEX.write_text(block.sub(lambda m: m.group(1) + "\n".join(lines) + "\n" + m.group(2), text), encoding="utf-8")
    files = sorted(START.glob("*.png"))
    print(f"{len(files)} launch pictures, {sum(f.stat().st_size for f in files) // 1024} KB together, "
          f"the biggest {max(f.stat().st_size for f in files) / 1024:.1f} KB")


if __name__ == "__main__":
    main()
