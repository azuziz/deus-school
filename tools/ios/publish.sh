#!/usr/bin/env bash
# Puts the pictures on the branch «ios-shots», in the folder of the branch that was tested (lane/ios -> lane-ios), one folder
# per iPhone in it. An iPhone that wasn't in this run keeps its older pictures; its part of the page says how old they are.
# The branch is always one commit without history; folders of other branches stay, folders of deleted branches go.
# Two runs can finish at the same moment: the push only counts if nobody else pushed in between, otherwise again.
set -euo pipefail
SHOTS=$(cd "$1" && pwd)
FOLDER=${GITHUB_REF_NAME//\//-}
URL="https://x-access-token:${GH_TOKEN}@github.com/${GITHUB_REPOSITORY}"
REF=refs/heads/ios-shots

DIR=$(mktemp -d); cd "$DIR"
git init -q -b work
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"

for try in 1 2 3 4 5; do
  rm -rf .git/index ./*
  OLD=""
  if git fetch -q --depth 1 "$URL" "$REF" 2>/dev/null; then
    OLD=$(git rev-parse FETCH_HEAD)
    git read-tree FETCH_HEAD; git checkout-index -a -q
    LIVE=$(git ls-remote --heads "$URL" | sed 's#.*refs/heads/##; s#/#-#g')
    for d in */; do grep -qx "${d%/}" <<< "$LIVE" || rm -rf "$d"; done
  fi
  mkdir -p "$FOLDER"
  for phone in "$SHOTS"/*/; do name=$(basename "$phone"); rm -rf "${FOLDER:?}/$name"; cp -R "$phone" "$FOLDER/$name"; done
  find "$FOLDER" -mindepth 1 -maxdepth 1 | while read -r old; do [ -f "$old/page.md" ] || rm -rf "$old"; done   # nothing without its page
  { echo "# DEUS Lernen on iPhones: $GITHUB_REF_NAME"; echo
    echo "Simulators with Apple's own Safari and Home Screen, made-up data. Not real iPhones: no Telegram app, no real network, no real speed."; echo
    cat "$FOLDER"/*/page.md; } > "$FOLDER.md" && mv "$FOLDER.md" "$FOLDER/README.md"
  git add -A
  NEW=$(git commit-tree "$(git write-tree)" -m "iPhone pictures: ${GITHUB_REF_NAME} ${GITHUB_SHA::7}")
  if git push -q --force-with-lease="$REF:$OLD" "$URL" "$NEW:$REF"; then
    echo "On the branch ios-shots, folder $FOLDER:"; git ls-files "$FOLDER"; exit 0
  fi
  sleep $((try * 3))
done
echo "::error::the pictures could not be pushed to ios-shots"; exit 1
