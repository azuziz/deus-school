#!/usr/bin/env bash
# One iPhone in the simulator, from its first start to a folder of pictures. For a Mac with Xcode (GitHub's runners do):
#   tools/ios/run.sh small ru shots/small        small | large, the phone's language, where the pictures go
# The app runs under its real address, https://deus-school.com/app/: this Mac sends that name to the stand-in for the bot
# (tools/mock) with a throwaway certificate that only this simulator trusts. Nothing reaches the real bot.
set -uo pipefail
cd "$(dirname "$0")/../.."
SIZE=${1:-small}; SPEAK=${2:-ru}; mkdir -p "${3:-shots}"; OUT=$(cd "${3:-shots}" && pwd)
WORK=$(mktemp -d); FAILED=0
step() { echo "::group::$1 ($(date +%T))"; }; done_() { echo "::endgroup::"; }

step "The stand-in for the bot, as https://deus-school.com"
tools/ios/certificate.sh "$WORK/cert"
grep -q "deus-school.com" /etc/hosts || printf '127.0.0.1 deus-school.com\n::1 deus-school.com\n' | sudo tee -a /etc/hosts > /dev/null
sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder || true
node tools/mock/server.mjs --host :: --port 8793 --secure 443 --cert "$WORK/cert/site.pem" --key "$WORK/cert/site.key" > "$OUT/mock.log" 2>&1 &
MOCK=$!; trap 'kill $MOCK 2>/dev/null' EXIT
for i in $(seq 20); do curl -sf -o /dev/null http://localhost:8793/app/ && break; sleep 0.5; done
curl -sf --cacert "$WORK/cert/ca.pem" https://deus-school.com/app/config.js | grep -E "api|files" || { echo "::error::the stand-in does not answer as deus-school.com"; cat "$OUT/mock.log"; exit 1; }
node tools/ios/texts.mjs "$SPEAK" > "$WORK/texts.json"
done_

step "The iPhone starts, the tests are built"
ID=$(node tools/ios/phone.mjs "$SIZE" "$SPEAK" 2> "$OUT/phone.txt") || { cat "$OUT/phone.txt"; exit 1; }
cat "$OUT/phone.txt"
xcrun simctl boot "$ID"
( xcrun simctl bootstatus "$ID" -b | tail -1; echo "phone ready $(date +%T)" ) & BOOT=$!
( tools/ios/shell.sh "$WORK/shell" > "$OUT/shell-build.log" 2>&1; echo "native app built ($?) $(date +%T)" ) & SHELL_BUILD=$!
xcodebuild build-for-testing -quiet -project tools/ios/Shots.xcodeproj -scheme Shots -destination "generic/platform=iOS Simulator" \
  -derivedDataPath "$WORK/build" > "$OUT/build.log" 2>&1 || { grep -E "error:|warning: .*Shots" "$OUT/build.log" | sort -u | head -40; tail -20 "$OUT/build.log"; echo "::error::the UI tests do not build"; exit 1; }
echo "tests built $(date +%T)"
wait $BOOT $SHELL_BUILD
NATIVE=no
if [ -d "$WORK/shell/App.app" ]; then xcrun simctl install "$ID" "$WORK/shell/App.app" && NATIVE=yes
elif [ -d apk/ios ]; then echo "::error::the native app does not build"; grep -E "error:" "$OUT/shell-build.log" | sort -u | head -40; tail -15 "$OUT/shell-build.log"; FAILED=1; fi
xcrun simctl keychain "$ID" add-root-cert "$WORK/cert/ca.pem"
xcrun simctl status_bar "$ID" override --time "9:41" --dataNetwork wifi --wifiMode active --wifiBars 3 --cellularMode active --cellularBars 4 --batteryState charged --batteryLevel 100
done_

step "The walks"
TEST_RUNNER_SHOTS="$OUT" TEST_RUNNER_APP_URL="https://deus-school.com/app/" TEST_RUNNER_MOCK_URL="https://deus-school.com" TEST_RUNNER_TEXTS="$WORK/texts.json" TEST_RUNNER_SHELL="$NATIVE" \
  xcodebuild test-without-building -project tools/ios/Shots.xcodeproj -scheme Shots -destination "id=$ID" -derivedDataPath "$WORK/build" \
  -resultBundlePath "$WORK/result.xcresult" > "$OUT/test.log" 2>&1 || FAILED=1
done_
grep -E "^Test Case .*(passed|failed|skipped)|error:|^NOTE |^LOST " "$OUT/test.log" | sort -u | head -80
ls "$OUT"
exit $FAILED
