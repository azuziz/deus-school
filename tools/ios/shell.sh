#!/usr/bin/env bash
# Builds the native iPhone app (apk/ios) for the simulator:  tools/ios/shell.sh FOLDER  leaves FOLDER/App.app.
# It is the same app as for a phone: it opens the address in apk/capacitor.config.json. On the test Mac that address is
# answered by the stand-in for the bot (run.sh).
set -euo pipefail
cd "$(dirname "$0")/../../apk"
[ -d ios/App ] || { echo "no native app on this branch"; exit 0; }
mkdir -p "$1"; TO=$(cd "$1" && pwd); BUILD=$(mktemp -d)
npm ci --no-audit --no-fund
npx cap sync ios
xcodebuild build -quiet -project ios/App/App.xcodeproj -scheme App -configuration Debug -destination "generic/platform=iOS Simulator" \
  -derivedDataPath "$BUILD" ONLY_ACTIVE_ARCH=YES ARCHS=arm64
cp -R "$BUILD/Build/Products/Debug-iphonesimulator/App.app" "$TO/"
