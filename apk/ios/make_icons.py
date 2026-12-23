"""Draws the iPhone app's icon (light, dark, tinted) and the mark on its launch screen from the DEUS mark
(assets/favicon.svg). Run from apk/ios/: python3 make_icons.py (needs Pillow). The Android ones: ../tools/make_icons.py."""

import json
from pathlib import Path

from PIL import Image, ImageDraw

ASSETS = Path(__file__).resolve().parent / "App/App/Assets.xcassets"
INK, CREAM, RED, GOLD = "#16181d", "#f6f3ec", "#c8352c", "#e3a414"
BARS = (8, 14, 20)       # y of each bar in the 32-unit mark; x 7..25, height 4.5, radius 2
SS = 4                   # supersampling for smooth edges


def mark(size: int, background, bars, radius: float = 0, edge: float = 0) -> Image.Image:
    big = size * SS
    unit = big / 32
    image = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    if background:
        draw.rounded_rectangle((0, 0, big - 1, big - 1), radius=radius * unit, fill=background)
    if edge:   # a hairline, as around the mark on the web app's log-in screen in the dark theme
        draw.rounded_rectangle((0, 0, big - 1, big - 1), radius=radius * unit, outline="#2d2f34", width=round(edge * SS))
    for y, colour in zip(BARS, bars):
        draw.rounded_rectangle((7 * unit, y * unit, 25 * unit, (y + 4.5) * unit), radius=2 * unit, fill=colour)
    return image.resize((size, size), Image.LANCZOS)


def save(folder: Path, contents: dict) -> None:
    (folder / "Contents.json").write_text(json.dumps({**contents, "info": {"author": "xcode", "version": 1}}, indent=2) + "\n")


def colour(name: str, light: str, dark: str) -> None:
    folder = ASSETS / f"{name}.colorset"
    folder.mkdir(parents=True, exist_ok=True)
    def one(value: str) -> dict:
        parts = {key: f"0x{value[at:at + 2].upper()}" for key, at in (("red", 1), ("green", 3), ("blue", 5))}
        return {"color-space": "srgb", "components": {**parts, "alpha": "1.000"}}
    save(folder, {"colors": [
        {"idiom": "universal", "color": one(light)},
        {"idiom": "universal", "appearances": [{"appearance": "luminosity", "value": "dark"}], "color": one(dark)}]})


def main() -> None:
    icon = ASSETS / "AppIcon.appiconset"
    icon.mkdir(parents=True, exist_ok=True)
    mark(1024, INK, (CREAM, RED, GOLD)).convert("RGB").save(icon / "icon.png", optimize=True)             # iOS rounds the corners itself
    mark(1024, None, (CREAM, RED, GOLD)).save(icon / "icon-dark.png", optimize=True)                      # iOS puts its own dark background behind it
    mark(1024, "#000000", ("#ffffff", "#8c8c8c", "#c8c8c8")).convert("L").save(icon / "icon-tinted.png", optimize=True)
    size = {"idiom": "universal", "platform": "ios", "size": "1024x1024"}
    look = lambda value: {"appearances": [{"appearance": "luminosity", "value": value}]}
    save(icon, {"images": [{**size, "filename": "icon.png"}, {**size, **look("dark"), "filename": "icon-dark.png"}, {**size, **look("tinted"), "filename": "icon-tinted.png"}]})

    launch = ASSETS / "LaunchMark.imageset"
    launch.mkdir(parents=True, exist_ok=True)
    images = []
    for scale in (2, 3):
        for name, edge in (("light", 0), ("dark", scale)):
            file = f"mark-{name}@{scale}x.png"
            mark(88 * scale, INK, (CREAM, RED, GOLD), radius=8, edge=edge).save(launch / file, optimize=True)
            images.append({"idiom": "universal", "scale": f"{scale}x", "filename": file, **(look("dark") if name == "dark" else {})})
    save(launch, {"images": images})

    # the web app's own background and quiet text (app/app.css), light and dark: nothing flashes between the launch screen and the page
    colour("LaunchBackground", "#f6f3ec", "#121317")
    colour("LaunchText", "#5d6068", "#a3a3a8")


if __name__ == "__main__":
    main()
