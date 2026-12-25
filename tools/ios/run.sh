#!/usr/bin/env bash
# iPhones in the simulator, one after the other, each from its very first start to a folder of pictures. For a Mac with Xcode
# (GitHub's runners do):
#   tools/ios/run.sh shots large:en small:ru        where the pictures go; then size:language of each iPhone (phone.mjs)
# The app runs under its real address, https://deus-school.com/app/: this Mac sends that name to the stand-in for the bot
# (tools/mock) with a throwaway certificate that only these simulators trust. Nothing reaches the real bot.
#   APP_REF=lane/iphone   looks at the website of another branch instead of this one's
#   AFTER="command"       runs after each group of walks (the workflow puts the pictures online then)
#   WITHOUT_NATIVE=1      only the website, not the native app
#   WALKS="Guide Shell"   only these walks (the classes in Shots/), not all of them
#   BUILT=folder          keeps the built tests and the built native app there; what is already in it isn't built again
set -uo pipefail
cd "$(dirname "$0")/../.."
mkdir -p "$1"; SHOTS=$(cd "$1" && pwd); shift
WORK=$(mktemp -d); RAW="$WORK/raw"; mkdir -p "$RAW"; FAILED=0; KILL=""
trap 'kill $KILL 2>/dev/null' EXIT
step() { echo "::group::$1 ($(date +%T))"; }; done_() { echo "::endgroup::"; }

# Who answers as https://deus-school.com: this Mac («here») or the real website («away»)? While it is the real one, the names of the
# bot and of the visitor counter end at this Mac, where nobody has a certificate for them: a test must reach neither of the two.
deus_school() {
  local bot="" names="deus-school.com" name
  if [ "$1" = away ]; then
    bot=$(sed -nE 's#^ *(api|files): *"https://([^/"]+).*#\2#p' "$SITE/app/config.js" | sort -u)
    [ -n "$bot" ] || { echo "::error::the bot's address is not in app/config.js, so it can't be kept out"; return 1; }
    names="$bot static.cloudflareinsights.com cloudflareinsights.com"
  fi
  sudo perl -ni -e 'print unless /deus-school\.com|# DEUS test/' /etc/hosts
  for name in $names; do printf '127.0.0.1 %s # DEUS test\n::1 %s # DEUS test\n' "$name" "$name"; done | sudo tee -a /etc/hosts > /dev/null
  sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder || true; sleep 1
  for name in $bot; do
    if curl -s -m 8 -o /dev/null "https://$name/"; then echo "::error::the bot can still be reached"; return 1; fi
  done
}

step "This Mac"
case " $*" in *" small:"*|*" large:"*)   # the newest iPhones need Xcode 26: on macos-15 it is there, but not the one in use
  if [ "$(xcodebuild -version | sed -n '1s/[^0-9]*\([0-9]*\).*/\1/p')" -lt 26 ]; then
    systems=$(xcrun simctl list runtimes)
    for xcode in $(ls -d /Applications/Xcode_26*.app | sort -rV); do   # the newest one that has its own iOS on this Mac
      sdk=$(DEVELOPER_DIR="$xcode/Contents/Developer" xcrun --sdk iphonesimulator --show-sdk-version)
      if grep -q "iOS $sdk " <<< "$systems"; then export DEVELOPER_DIR="$xcode/Contents/Developer"; echo "$xcode, iOS $sdk"; break; fi
    done
  fi;;
esac
sw_vers -productVersion; xcodebuild -version | tr '\n' ' '; echo; ls -d /Applications/Xcode*.app | tr '\n' ' '; echo; xcrun simctl list runtimes | grep iOS
done_

step "The website and the stand-in for the bot, as https://deus-school.com"
SITE=$PWD
if [ -n "${APP_REF:-}" ]; then
  git fetch -q --depth 1 origin "$APP_REF" && git worktree add -q --detach "$WORK/site" FETCH_HEAD && SITE="$WORK/site"
fi
echo "${APP_REF:-${GITHUB_REF_NAME:-this branch}} $(git -C "$SITE" log -1 --format='%h, %s')" | tee "$RAW/app.txt"
tools/ios/certificate.sh "$WORK/cert"
PAPER="--cert $WORK/cert/site.pem --key $WORK/cert/site.key"
deus_school here
node tools/mock/server.mjs --host :: --port 8793 --secure 443 $PAPER --root "$SITE" > "$RAW/mock.log" 2>&1 & KILL="$KILL $!"
for i in $(seq 20); do curl -sf -o /dev/null http://localhost:8793/app/ && break; sleep 0.5; done
curl -sf --cacert "$WORK/cert/ca.pem" https://deus-school.com/app/config.js | grep -E "api:|files:" || { echo "::error::the stand-in does not answer as deus-school.com"; cat "$RAW/mock.log"; exit 1; }
done_

mkdir -p "${BUILT:=$WORK/built}"; BUILT=$(cd "$BUILT" && pwd)
tests() { ls "$BUILT"/tests/*.xctestrun 2>/dev/null | head -1; }

# The native app (apk/ios) is built once, beside the first iPhone's later walks. Not beside its Home Screen walk: on a busy Mac
# Safari did not answer for a minute.
NATIVE=""; SHELL_BUILD=""
build_native_app() {
  [ -z "$NATIVE$SHELL_BUILD" ] || return 0
  if [ -n "${WITHOUT_NATIVE:-}" ]; then NATIVE=no
  elif [ -d "$BUILT/native/App.app" ]; then echo "the native app is already built"; SHELL_BUILD=done
  else tools/ios/shell.sh "$BUILT/native" > "$RAW/shell-build.log" 2>&1 & SHELL_BUILD=$!; fi
}
native_app() {
  [ -n "$NATIVE" ] && return
  if [ "$SHELL_BUILD" != done ]; then wait "$SHELL_BUILD"; echo "native app built ($?) $(date +%T)"; fi   # a bare «wait» would wait for the stand-in too
  NATIVE=no
  if [ -d "$BUILT/native/App.app" ]; then NATIVE=yes
  elif [ -d apk/ios/App ]; then
    echo "::error::the native app does not build"; FAILED=1
    grep -E "error:" "$RAW/shell-build.log" | sort -u | head -40; tail -15 "$RAW/shell-build.log"
    results   # its log goes online too
  fi
}

results() {
  step "Pictures and results"
  python3 tools/ios/results.py "$RAW" "$SHOTS"
  case $? in
    0) ;;
    3) FAILED=1; echo "::error::pictures called dark are light" ;;
    *) FAILED=1; done_; return ;;
  esac
  [ -n "${AFTER:-}" ] && bash -c "$AFTER"
  done_
}

walk() {   # name of the log, then test classes (or class/test): the pictures of each group go online before the next one starts
  local log="$OUT/test-$1.log" only="" name one some; shift
  for name in "$@"; do   # «HomeScreen1» in WALKS: its test1 alone, «Metro4 Metro5»: these two
    case $name in */*) only="$only -only-testing:Shots/$name"; continue;; esac
    some=$(printf '%s\n' ${WALKS:-} | sed -nE "s/^$name([0-9]+)$/\1/p")
    [ -n "$some" ] || only="$only -only-testing:Shots/$name"
    for one in $some; do only="$only -only-testing:Shots/$name/$(grep -oE "test${one}_[A-Za-z0-9_]+" "tools/ios/Shots/$name.swift" | head -1)"; done
  done
  step "$PHONE: $*"
  curl -s "http://localhost:8793/mock/reset" > /dev/null
  TEST_RUNNER_SHOTS="$OUT" TEST_RUNNER_TEXTS="$WORK/texts.json" TEST_RUNNER_NATIVE="$NATIVE" \
  TEST_RUNNER_APP_URL="https://deus-school.com/app/" TEST_RUNNER_MOCK_URL="https://deus-school.com" TEST_RUNNER_HAND_URL="https://deus-school.com:8444" \
    perl -e 'alarm shift; exec @ARGV' 1500 xcodebuild test-without-building -xctestrun "$(tests)" -destination "id=$ID" -derivedDataPath "$WORK/runs" \
    -collect-test-diagnostics never -test-timeouts-enabled YES -default-test-execution-time-allowance 600 -maximum-test-execution-time-allowance 600 $only > "$log" 2>&1 || FAILED=1
  done_
  grep -E "^Test Case .*(passed|failed|skipped)|error:|^NOTE |^LOST " "$log" | sort -u | head -90
  results
}

one_iphone() {   # size language
  PHONE="$1, $2"; OUT="$RAW/$1-$2"; mkdir -p "$OUT"
  step "$PHONE: the iPhone starts"
  ID=$(node tools/ios/phone.mjs "$1" "$2" 2> "$OUT/phone.txt") || { cat "$OUT/phone.txt"; return 1; }
  cat "$OUT/phone.txt"
  xcrun simctl boot "$ID"
  if [ -z "$(tests)" ]; then
    xcodebuild build-for-testing -quiet -project tools/ios/Shots.xcodeproj -scheme Shots -destination "generic/platform=iOS Simulator" \
      -derivedDataPath "$WORK/build" ONLY_ACTIVE_ARCH=YES ARCHS=arm64 > "$RAW/build.log" 2>&1 \
      || { grep -E "error:" "$RAW/build.log" | sort -u | head -40; tail -20 "$RAW/build.log"; echo "::error::the UI tests do not build"; return 1; }
    mkdir -p "$BUILT/tests" && cp -R "$WORK/build/Build/Products/" "$BUILT/tests/" && echo "tests built $(date +%T): $(tests)"
  fi
  xcrun simctl bootstatus "$ID" -b | tail -1; echo "phone ready $(date +%T)"
  status_bar() { xcrun simctl status_bar "$ID" override --time "9:41" --dataNetwork wifi --wifiMode active --wifiBars 3 --cellularMode active --cellularBars 4 --batteryState charged --batteryLevel 100; }
  status_bar
  node tools/ios/texts.mjs "$2" "$SITE/app/i18n.js" > "$WORK/texts.json"
  node tools/ios/hand.mjs "$ID" "$OUT" $PAPER > "$OUT/hand.log" 2>&1 & local hand=$!; KILL="$KILL $hand"
  done_

  wanted() { local name=" $1[0-9]* "; [ -z "${WALKS:-}" ] || [[ " $WALKS " =~ $name ]]; }
  if [ -n "${WALKS:-}" ] && wanted Icon; then   # the real page, before this phone knows our certificate
    if deus_school away; then
      { curl -sI https://deus-school.com/app-next/; curl -s https://deus-school.com/app-next/; } | tr -d '\r' \
        | grep -iE '^(HTTP/|server:|last-modified:)|Generated by|rel="(icon|manifest|apple-touch-icon)"' | tee "$OUT/real-page.txt"
      if grep -qE '^HTTP/[0-9.]+ 200' "$OUT/real-page.txt"; then walk real Icon/test1_TheRealPreview
      else echo "::error::the real page can't be reached"; FAILED=1; fi
    else FAILED=1; fi
    deus_school here
    # started again, so that no open connection and no remembered address leads to the real page any more
    xcrun simctl shutdown "$ID"; xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b | tail -1; status_bar
  fi
  xcrun simctl keychain "$ID" add-root-cert "$WORK/cert/ca.pem"
  [[ " ${WALKS:-} " == *" Icon "* ]] && walk icon $(grep -oE "test[2-9]_[A-Za-z]+" tools/ios/Shots/Icon.swift | sed 's#^#Icon/#')
  wanted HomeScreen && walk home HomeScreen   # first: nobody has been in this Safari yet, like a new student's
  wanted Shell || NATIVE=no
  build_native_app
  local others="" name
  for name in $(grep -hoE "class [A-Za-z]+: Look" tools/ios/Shots/*.swift | sed "s/class //; s/: Look//" | grep -vxE "Shell|HomeScreen|Coming|Behind|Bell|Icon"); do
    wanted "$name" && others="$others $name"
  done
  [ -n "$others" ] && walk web $others
  # only when asked for by name: without internet (Metro.swift), a new version and the off switch (Release.swift), iOS's own «Paste» at the
  # log-in (Paste.swift), the evening reminder (Bell.swift), and the iPhone that comes back after a minute, ten times with the service
  # worker and ten times without, a quarter of an hour each (ComeBack.swift)
  for name in Metro Release Paste Bell ComeBack ComeBackPlain; do [ -n "${WALKS:-}" ] && wanted "$name" && walk "$name" "$name"; done
  if [ -n "${WALKS:-}" ] && wanted Restart; then   # an exercise waits on the phone, which is switched off and on: is it still there?
    walk Restart1 Restart/test1_AnExerciseWaits
    xcrun simctl shutdown "$ID"; xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b | tail -1; status_bar
    walk Restart2 Restart/test2_ItIsStillThere
  fi
  native_app
  if [ "$NATIVE" = yes ]; then
    xcrun simctl install "$ID" "$BUILT/native/App.app"
    walk native Shell
  fi
  kill $hand; xcrun simctl shutdown "$ID"
}

for phone in "$@"; do
  one_iphone "${phone%:*}" "${phone#*:}" || { FAILED=1; results; }
done
exit $FAILED
