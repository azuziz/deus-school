#!/usr/bin/env bash
# An Android emulator without a window, for .github/workflows/android-test.yml (a GitHub Ubuntu runner with KVM).
#   emulator.sh images            the system images that exist, newest last
#   emulator.sh start <package> [ru-RU]   downloads that image, makes the phone «deus», waits until it has started and
#                                 switches it to that language
# The phone is a small, ordinary one: 720x1600 at 320 dpi = 360 dp wide.
set -euo pipefail

SDK="${ANDROID_HOME:?no Android SDK}"
SDKMANAGER="$(ls -d "$SDK"/cmdline-tools/latest/bin/sdkmanager "$SDK"/cmdline-tools/*/bin/sdkmanager 2>/dev/null | head -1)"
AVDMANAGER="$(dirname "$SDKMANAGER")/avdmanager"
ADB="$SDK/platform-tools/adb"
LOG="${EMULATOR_LOG:-${RUNNER_TEMP:-/tmp}/emulator.log}"
# without this avdmanager puts the phone below $XDG_CONFIG_HOME, where the emulator doesn't look for it
export ANDROID_AVD_HOME="$HOME/.android/avd"

case "${1:-}" in
  images)
    "$SDKMANAGER" --list 2>/dev/null | grep -E '^ *system-images;' | grep -E 'x86_64' | awk '{print $1}' | sort -u -V
    ;;
  start)
    image="${2:?which system image}"
    (yes 2>/dev/null || true) | "$SDKMANAGER" --licenses >/dev/null 2>&1 || true
    "$SDKMANAGER" --install emulator platform-tools "$image" 2>&1 | tr '\r' '\n' | grep -vE '^ *\[|^ *$' || true
    # the emulator needs a few system libraries that a bare runner may not have
    own="$(find "$SDK/emulator/lib64" -type d 2>/dev/null | tr '\n' ':')"
    missing="$(for file in "$SDK"/emulator/qemu/linux-x86_64/qemu-system-x86_64*; do LD_LIBRARY_PATH="$own" ldd "$file" 2>/dev/null || true; done | awk '/not found/{print $1}' | sort -u | tr '\n' ' ')"
    if [ -n "$missing" ]; then
      echo "missing libraries: $missing"
      sudo apt-get update -qq && sudo apt-get install -y -qq --no-install-recommends libpulse0 libnss3 libnspr4 libxkbfile1 libxcb-cursor0 libgl1 libasound2t64 >/dev/null
    fi
    "$SDK/emulator/emulator" -version | head -1
    "$SDK/emulator/emulator" -accel-check | tail -2 || true
    mkdir -p "$ANDROID_AVD_HOME"
    echo no | "$AVDMANAGER" create avd --force --name deus --package "$image" >/dev/null
    ini="$ANDROID_AVD_HOME/deus.avd/config.ini"
    sed -i -E '/^(hw\.lcd\.|hw\.ramSize|hw\.cpu\.ncore|disk\.dataPartition\.size|hw\.keyboard|skin\.|showDeviceFrame|hw\.audioInput|vm\.heapSize)/d' "$ini"
    cat >> "$ini" <<INI
hw.lcd.width=720
hw.lcd.height=1600
hw.lcd.density=320
hw.ramSize=4096
hw.cpu.ncore=4
hw.keyboard=yes
hw.audioInput=yes
vm.heapSize=512
disk.dataPartition.size=4096M
showDeviceFrame=no
INI
    # shellcheck disable=SC2086
    nohup "$SDK/emulator/emulator" -avd deus -no-window -no-boot-anim -no-snapshot -gpu swiftshader_indirect -noaudio \
      -camera-back none -camera-front none ${EMULATOR_FLAGS:-} >"$LOG" 2>&1 &
    pid=$!
    fail() { echo "::error::the emulator didn't start: $1"; echo "--- emulator log"; tail -60 "$LOG"; exit 1; }
    echo "emulator started, waiting for Android"
    for i in $(seq 1 60); do
      kill -0 "$pid" 2>/dev/null || fail "it stopped by itself"
      [ "$("$ADB" get-state 2>/dev/null)" = device ] && break
      [ "$i" = 60 ] && fail "no answer from it after two minutes"
      sleep 2
    done
    for i in $(seq 1 180); do
      [ "$("$ADB" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break
      kill -0 "$pid" 2>/dev/null || fail "it stopped while Android was starting"
      [ "$i" = 180 ] && fail "Android wasn't up after six minutes"
      sleep 2
    done
    # the launcher is there a little after «boot completed»
    for i in $(seq 1 30); do "$ADB" shell pm path android >/dev/null 2>&1 && break; sleep 1; done
    "$ADB" root >/dev/null 2>&1 || true
    sleep 1; "$ADB" wait-for-device
    "$ADB" shell settings put global hide_error_dialogs 1   # «Pixel Launcher isn't responding» on a slow computer; read when Android starts
    if [ -n "${3:-}" ]; then
      "$ADB" shell "setprop persist.sys.locale $3; stop; setprop sys.boot_completed 0; start"
      for i in $(seq 1 90); do
        [ "$("$ADB" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && "$ADB" shell pm path android >/dev/null 2>&1 && break
        [ "$i" = 90 ] && fail "Android wasn't back in $3 after three minutes"
        sleep 2
      done
    fi
    "$ADB" shell settings put global window_animation_scale 0
    "$ADB" shell settings put global transition_animation_scale 0
    "$ADB" shell settings put global animator_duration_scale 0
    "$ADB" shell input keyevent 82 || true
    echo "Android $("$ADB" shell getprop ro.build.version.release | tr -d '\r') (API $("$ADB" shell getprop ro.build.version.sdk | tr -d '\r')) is up"
    ;;
  *) sed -n '2,7p' "$0"; exit 2 ;;
esac
