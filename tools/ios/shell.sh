#!/usr/bin/env bash
# Builds the native iPhone app (apk/ios) for the simulator:  tools/ios/shell.sh FOLDER  leaves FOLDER/App.app.
# It is the same app as for a phone: it opens the address in apk/capacitor.config.json. On the test Mac that address is
# answered by the stand-in for the bot (run.sh).
set -euo pipefail
cd "$(dirname "$0")/../../apk"
[ -d ios/App ] || { echo "no native app on this branch"; exit 0; }
mkdir -p "$1"; TO=$(cd "$1" && pwd); BUILD=$(mktemp -d)
# Nothing here may hang: Xcode 26 on macos-15 sat still for 45 minutes and kept the Mac from everybody else.
limit() { local seconds=$1; shift; echo "$(date +%T) $*"; perl -e 'alarm shift; exec @ARGV' "$seconds" "$@"; }
PROJECT=(-project ios/App/App.xcodeproj -scheme App -derivedDataPath "$BUILD" -clonedSourcePackagesDirPath "$BUILD/packages")
limit 400 npm ci --no-audit --no-fund
limit 60 npx cap sync ios
limit 240 xcodebuild -resolvePackageDependencies "${PROJECT[@]}" \
  || limit 240 xcodebuild -resolvePackageDependencies "${PROJECT[@]}" -scmProvider system
limit 900 xcodebuild build "${PROJECT[@]}" -configuration Debug -destination "generic/platform=iOS Simulator" \
  ONLY_ACTIVE_ARCH=YES ARCHS=arm64 | grep -vE "^    |^$" | cut -c1-300
cp -R "$BUILD/Build/Products/Debug-iphonesimulator/App.app" "$TO/"
echo "$(date +%T) done"
