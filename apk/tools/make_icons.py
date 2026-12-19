"""Draws the Android icons and splash pictures of DEUS Lernen from the DEUS mark (assets/favicon.svg: a dark
rounded square with a cream, a red and a gold bar). Run from apk/: python3 tools/make_icons.py (needs Pillow).
The adaptive icon itself is vector (res/drawable/ic_launcher_foreground.xml); these PNGs are for Android 7
(no adaptive icons) and for the splash before Android 12."""

from pathlib import Path

from PIL import Image, ImageDraw

RES = Path(__file__).resolve().parent.parent / "android/app/src/main/res"
INK, CREAM, RED, GOLD = "#16181d", "#f6f3ec", "#c8352c", "#e3a414"
BARS = ((8, CREAM), (14, RED), (20, GOLD))   # y of each bar in the 32-unit mark; x 7..25, height 4.5, radius 2
DENSITIES = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
SS = 4   # supersampling for smooth edges


def mark(size: int, round_icon: bool = False) -> Image.Image:
    big = size * SS
    image = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    unit = big / 32
    if round_icon:
        draw.ellipse((0, 0, big - 1, big - 1), fill=INK)
    else:
        draw.rounded_rectangle((0, 0, big - 1, big - 1), radius=7 * unit, fill=INK)
    for y, colour in BARS:
        draw.rounded_rectangle((7 * unit, y * unit, 25 * unit, (y + 4.5) * unit), radius=2 * unit, fill=colour)
    return image.resize((size, size), Image.LANCZOS)


def main() -> None:
    for name, scale in DENSITIES.items():
        folder = RES / f"mipmap-{name}"
        mark(round(48 * scale)).save(folder / "ic_launcher.png")
        mark(round(48 * scale), round_icon=True).save(folder / "ic_launcher_round.png")
        (folder / "ic_launcher_foreground.png").unlink(missing_ok=True)   # the foreground is vector now
    for splash in RES.glob("drawable*/splash.png"):
        width, height = Image.open(splash).size
        canvas = Image.new("RGB", (width, height), CREAM)
        side = round(min(width, height) * 0.22)
        canvas.paste(mark(side), ((width - side) // 2, (height - side) // 2), mark(side))
        canvas.save(splash)


if __name__ == "__main__":
    main()
