#!/usr/bin/env bash
# Ship the next DEUS Lernen version to students (calendar-bot docs/app_plan/SHIP.md, phase 1).
#
#   tools/ship_app.sh            check and build the commit on a copy of main, show it, push nothing
#   tools/ship_app.sh --push     the same, then push it to main (GitHub Pages publishes it for everyone)
#
# Only when the owner has said «go» for phase 1. It copies app/ of the branch app-next (as pushed) over app/
# on main and nothing else: not apk/, not tools/, not app-next/ (the teacher's preview stays as it is).
#
# It refuses when:
#   - app/ on main was changed since app-next branched off (outside app/farsi): that change would be lost,
#     so bring it into app-next first;
#   - a changed file keeps its ?v= number (phones would keep the old file): index.html's numbers for the
#     files it loads, COURSE_FILES in app.js for a course's folder, GUIDE_V and IPHONE_V there for install.* and
#     iphone.js, native.js's number in platform.js, get/index.html's own numbers for the «Get the app» page.
# The Persian course is never touched: app/farsi stays as it is on main, and so does its COURSE_FILES entry.
#
# Undo: git revert <the commit it prints> on main and push - the old app is back within a minute or two.
# Students' progress lives on the bot, so neither the ship nor the undo touches it (docs/APP.md section 8).
set -euo pipefail

BRANCH=app-next
PUSH=0
[ "${1:-}" = "--push" ] && PUSH=1

ROOT=$(git rev-parse --show-toplevel)
cd "$ROOT"
git fetch -q origin main "$BRANCH"
SRC=$(git rev-parse --short "origin/$BRANCH")
BASE=$(git merge-base origin/main "origin/$BRANCH")
WORK=$(mktemp -d)
trap 'cd "$ROOT"; git worktree remove --force "$WORK/main" >/dev/null 2>&1 || true; rm -rf "$WORK"' EXIT

# 1. nothing on main's app/ that app-next doesn't have
if ! git diff --quiet "$BASE" origin/main -- app ':(exclude)app/farsi'; then
  echo "app/ on main changed since $BRANCH branched off ($(git rev-parse --short "$BASE")):" >&2
  git log --oneline "$BASE..origin/main" -- app ':(exclude)app/farsi' >&2
  echo "bring these into $BRANCH first (merge main into it), then run this again" >&2
  exit 1
fi

# 2. main + app-next's app/ (without farsi)
git worktree add -q --detach "$WORK/main" origin/main
mkdir -p "$WORK/next"
git archive "origin/$BRANCH" app | tar -x -C "$WORK/next" --exclude=app/farsi
find "$WORK/main/app" -mindepth 1 -maxdepth 1 ! -name farsi -exec rm -rf {} +
cp -r "$WORK/next/app/." "$WORK/main/app/"

# 3. the Persian course's entry in COURSE_FILES stays main's; then the ?v= numbers
python3 - "$WORK/main/app" <<'PY'
import pathlib, re, subprocess, sys
app = pathlib.Path(sys.argv[1])

def old(path):
    run = subprocess.run(["git", "show", f"origin/main:app/{path}"], capture_output=True)
    return run.stdout if run.returncode == 0 else None

def courses(text):
    found = re.search(r"const COURSE_FILES = \{(.*?)\};", text)
    if not found:
        sys.exit("app.js: COURSE_FILES not found, update tools/ship_app.sh")
    return found, {key: (file, int(v)) for key, file, v in re.findall(r'(\w+): \["([^"]+)", (\d+)\]', found.group(1))}

js = (app / "app.js").read_text()
found, new_courses = courses(js)
_, old_courses = courses(old("app.js").decode())
if "farsi" in old_courses:
    file, v = old_courses["farsi"]
    js = re.sub(r'farsi: \["[^"]+", \d+\]', f'farsi: ["{file}", {v}]', js, count=1)
    (app / "app.js").write_text(js)
    _, new_courses = courses(js)

def changed(path):
    return old(path) != (app / path).read_bytes()

problems = []
index_new = (app / "index.html").read_text()
index_old = (old("index.html") or b"").decode()
refs = lambda text: {name: int(v) for name, v in re.findall(r'(?:href|src)="([\w./-]+\.(?:js|css))\?v=(\d+)"', text)}
new_refs, old_refs = refs(index_new), refs(index_old)
for name, v in sorted(new_refs.items()):
    if (app / name).exists() and changed(name) and name in old_refs and v <= old_refs[name]:
        problems.append(f"index.html: {name} changed but keeps ?v={v}")
for key, (file, v) in sorted(new_courses.items()):
    if key == "farsi":
        continue
    folder = app / file.split("/")[0]
    files = [p.relative_to(app).as_posix() for p in folder.rglob("*") if p.is_file() and p.suffix in (".js", ".css")]
    if any(changed(p) for p in files) and key in old_courses and v <= old_courses[key][1]:
        problems.append(f"app.js COURSE_FILES: {key} changed but keeps version {v}")
# files app.js loads by itself, and the «Get the app» page, which has numbers of its own
number = lambda text, name: int((re.search(rf"const {name} = (\d+);", text) or [0, 0])[1])
js_old = old("app.js").decode()
for name, files in {"GUIDE_V": ("install.js", "install.css"), "IPHONE_V": ("iphone.js",)}.items():
    if any(old(f) is not None and changed(f) for f in files) and number(js, name) <= number(js_old, name):
        problems.append(f"app.js: {' or '.join(files)} changed but {name} is still {number(js, name)}")
native = lambda text: int((re.search(r'"native\.js\?v=(\d+)"', text) or [0, 0])[1])   # the Android app's part, loaded by platform.js
if old("native.js") is not None and changed("native.js") and native((app / "platform.js").read_text()) <= native(old("platform.js").decode()):
    problems.append("platform.js: native.js changed but keeps its ?v=")
if (app / "get/index.html").exists() and old("get/index.html"):
    get_new, get_old = refs((app / "get/index.html").read_text()), refs(old("get/index.html").decode())
    for name, v in sorted(get_new.items()):
        path = name[3:] if name.startswith("../") else f"get/{name}"
        if (app / path).exists() and changed(path) and name in get_old and v <= get_old[name]:
            problems.append(f"get/index.html: {name} changed but keeps ?v={v}")
if problems:
    sys.exit("\n".join(problems))
for name, v in sorted(new_refs.items()):
    print(f"  {name} ?v={old_refs.get(name, '-')} -> {v}")
for key, (file, v) in sorted(new_courses.items()):
    print(f"  {file} v{old_courses.get(key, ('', '-'))[1]} -> {v}")
PY

cd "$WORK/main"
git add -A app
if git diff --cached --quiet; then
  echo "app/ on main is already $BRANCH ($SRC) - nothing to ship"
  exit 0
fi
if ! git diff --cached --quiet -- app/farsi; then echo "app/farsi would change - stopping" >&2; exit 1; fi
git commit -q -m "DEUS Lernen: the app from the branch $BRANCH ($SRC) goes live for students"
SHIP=$(git rev-parse --short HEAD)
git show --stat --format='%h %s' HEAD | tail -n 12
if [ "$PUSH" = 0 ]; then
  echo "checked, not pushed (run with --push to ship)"
  exit 0
fi
for wait in 0 2 4 8 16; do
  sleep "$wait"
  if git push -q origin HEAD:main; then
    SHIP=$(git rev-parse --short HEAD)
    echo "shipped $SRC as $SHIP. Undo: git revert $SHIP on main, push"
    exit 0
  fi
  git fetch -q origin main && git rebase -q origin/main || true
done
echo "push failed" >&2
exit 1
