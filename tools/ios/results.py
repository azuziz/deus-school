#!/usr/bin/env python3
"""Turns what the iPhones brought back into something to look at: small pictures, one overview per iPhone, and a README
with a table of results:  python3 tools/ios/results.py RAW SHOTS  (needs Pillow). RAW is what tools/ios/run.sh collects, one
folder per iPhone; SHOTS is written anew each time, also one folder per iPhone with its part of the page (page.md);
publish.sh puts the parts together."""

import os
import re
import shutil
import sys
import time
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageStat

RAW, ROOT = Path(sys.argv[1]), Path(sys.argv[2])
SCALE = 0.5            # of the phone's own pixels: 603 x 1311 for an iPhone 17 Pro, enough to read every word
ROW = 760              # height of a picture in the overview
DARK = 110             # a picture called «dark» has to be darker than this on average (0 to 255; ours: 20 to 40, light ones over 190)
light_ones = []        # called dark, but light: the phone did not change its look, so nothing is proven about dark mode


def font(size: int):
    for name in ("DejaVuSans.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def overview(files: list[Path], target: Path) -> None:
    pictures = []
    for file in files:
        image = Image.open(file).convert("RGB")
        pictures.append((file.stem, image.resize((round(image.width * ROW / image.height), ROW), Image.LANCZOS)))
    if not pictures:
        return
    width = max(image.width for _, image in pictures) + 16
    per_row = min(6, len(pictures))
    rows = (len(pictures) + per_row - 1) // per_row
    sheet = Image.new("RGB", (per_row * width + 16, rows * (ROW + 46) + 16), "#8a8d94")
    draw, words = ImageDraw.Draw(sheet), font(17)
    for at, (name, image) in enumerate(pictures):
        x, y = 16 + (at % per_row) * width, 16 + (at // per_row) * (ROW + 46)
        draw.text((x, y), name, fill="white", font=words)
        sheet.paste(image, (x, y + 24))
    sheet.save(target, quality=80)


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8", errors="replace") if path.exists() else ""


def copy_log(file: Path, folder: Path) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    (folder / file.name).write_bytes(file.read_bytes()[-400_000:])   # the end says what happened


def one_phone(source: Path) -> list[str]:
    name, folder = source.name, ROOT / source.name
    folder.mkdir(parents=True)
    log = "\n".join(read(file) for file in sorted(source.glob("test-*.log"), key=lambda file: file.stat().st_mtime))
    branch, sha = os.environ.get("GITHUB_REF_NAME", "?"), os.environ.get("GITHUB_SHA", "")[:7]
    run = f"{os.environ.get('GITHUB_SERVER_URL', 'https://github.com')}/{os.environ.get('GITHUB_REPOSITORY', '')}/actions/runs/{os.environ.get('GITHUB_RUN_ID', '')}"
    lines = [f"## {name}: {read(source / 'phone.txt').strip() or 'no iPhone'}", "",
             f"{time.strftime('%Y-%m-%d %H:%M', time.gmtime())} UTC, [run]({run}) of {branch} {sha}, the app of {read(RAW / 'app.txt').strip()}", ""]
    walks = re.findall(r"Test Case '-\[\w+\.(\w+) (\w+)\]' (passed|failed|skipped) \(([\d.]+) seconds\)", log)
    errors = re.findall(r"(\w+\.swift):(\d+): error: -\[\w+\.(\w+) (\w+)\] : (.*)", log)
    if walks:
        signs = {"passed": "✅", "failed": "❌", "skipped": "–"}
        lines += ["| Walk | Result | Seconds |", "|---|---|---|"]
        lines += [f"| {group} {walk} | {signs[result]} {result} | {float(seconds):.0f} |" for group, walk, result, seconds in walks]
    else:
        lines += ["No walk ran: see `log/`."]
    lines += [""] + [f"- ❌ {file}:{line} {text}" for file, line, _, _, text in dict.fromkeys(errors)]
    lines += [f"- {note}" for note in dict.fromkeys(re.findall(r"^NOTE (.*)$", log, re.M))]

    pictures, dark, series = [], [], ("", None)
    for file in sorted(source.glob("*.png")):
        try:
            image = Image.open(file).convert("RGB")
        except OSError:
            continue   # cut off in the middle of writing
        burst = re.fullmatch(r"(.+)-\d\d", file.stem)   # many pictures of one moment (hand.mjs): only those on which something has changed
        if burst:
            tiny = image.resize((60, 130))
            if series[0] == burst[1] and ImageStat.Stat(ImageChops.difference(series[1], tiny).convert("L")).mean[0] < 0.4:
                continue
            series = (burst[1], tiny)
        small = folder / f"{file.stem}.jpg"
        image.resize((round(image.width * SCALE), round(image.height * SCALE)), Image.LANCZOS).save(small, quality=84)
        pictures.append(small)
        if "dark" in file.stem and "icon" not in file.stem:   # behind an icon is Apple's wallpaper
            brightness = round(ImageStat.Stat(image.convert("L")).mean[0])
            dark.append((file.stem, brightness))
    wrong = [f"{stem} ({brightness})" for stem, brightness in dark if brightness > DARK]
    light_ones.extend(wrong)
    if wrong:
        lines += [f"- ❌ called dark, but light (brightness of 255): {', '.join(wrong)}"]
    if len(dark) > len(wrong):
        lines += [f"- really dark (brightness of 255): {', '.join(f'{stem} ({brightness})' for stem, brightness in dark if brightness <= DARK)}"]
    for file in [*source.glob("*.txt"), *source.glob("*.log"), *RAW.glob("*.log")]:
        copy_log(file, folder / "log")
    if pictures:
        overview(pictures, folder / "overview.jpg")
        lines += ["", f"![{name}]({name}/overview.jpg)", "", " · ".join(f"[{p.stem}]({name}/{p.name})" for p in pictures)]
    return lines + [""]


def main() -> None:
    shutil.rmtree(ROOT, ignore_errors=True)
    ROOT.mkdir(parents=True)
    for source in sorted((folder for folder in RAW.iterdir() if folder.is_dir()), key=lambda folder: folder.stat().st_ctime):
        page = one_phone(source)
        (ROOT / source.name / "page.md").write_text("\n".join(page), encoding="utf-8")
        print("\n".join(line for line in page if not line.startswith("![")))


if __name__ == "__main__":
    main()
    sys.exit(3 if light_ones else 0)   # run.sh: the pictures go online all the same, the run turns red
