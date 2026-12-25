#!/usr/bin/env bash
# Looks into a finished APK, before it goes to anyone: finished.sh <file.apk> <address it must open> [any-key]
# (any-key: a try-out build that isn't signed with the release key)
# It opens our address over https and nothing else, it isn't a test build, it may use the microphone, its data stays out
# of every backup, and the links of the site are bound to the key it is signed with.
set -euo pipefail
apk="$1"; url="$2"; path="${url#https://deus-school.com}"
root="$(cd "$(dirname "$0")/../.." && pwd)"
tools="$(ls -d "${ANDROID_HOME:?no Android SDK}"/build-tools/* | sort -V | tail -1)"
bad=0
say() { if [ "$2" = ok ]; then echo "ok   $1"; else echo "::error::$apk: $1"; bad=1; fi; }
is() { if grep -qF -- "$3" <<<"$2"; then say "$1" ok; else say "$1 (missing: $3)" no; fi; }
isnt() { if grep -qiE -- "$3" <<<"$2"; then say "$1 (found: $3)" no; else say "$1" ok; fi; }

config="$(unzip -p "$apk" assets/capacitor.config.json | tr -d ' \n\t')"
manifest="$("$tools/aapt2" dump xmltree "$apk" --file AndroidManifest.xml)"
badging="$("$tools/aapt2" dump badging "$apk")"
is "opens deus-school.com" "$config" '"url":"https://deus-school.com"'
is "opens $path" "$config" "\"appStartPath\":\"$path\""
isnt "no plain http, no localhost, no other host in the config" "$config" 'http://|localhost|"cleartext":true|allowNavigation|"allowMixedContent":true'
isnt "no plain http allowed, no test certificates" "$manifest" 'usesCleartextTraffic.*(true|0xffffffff)|networkSecurityConfig'
isnt "no test certificate inside" "$(unzip -l "$apk")" 'test_ca'
isnt "not a test build" "$badging" 'application-debuggable|testOnly'
is "may ask for the microphone" "$badging" "android.permission.RECORD_AUDIO"
is "the second permission the recorder needs" "$badging" "android.permission.MODIFY_AUDIO_SETTINGS"
is "may ask to show the evening reminder" "$badging" "android.permission.POST_NOTIFICATIONS"
isnt "no exact alarm, no service that runs for ever, no place, no contacts" "$badging" "permission.(SCHEDULE_EXACT_ALARM|USE_EXACT_ALARM|FOREGROUND_SERVICE|ACCESS_(FINE|COARSE)_LOCATION|READ_CONTACTS|SYSTEM_ALERT_WINDOW|REQUEST_IGNORE_BATTERY)"
echo "     $(grep -oE "uses-permission: name='[^']+'" <<<"$badging" | sed -E "s/.*'(.*)'/\1/; s/.*\.//" | sort -u | tr '\n' ' ')"
echo "     $(stat -c %s "$apk") bytes"
if grep -E 'allowBackup' <<<"$manifest" | grep -qE '=false|0x0\b'; then say "backup is off" ok; else say "backup is off" no; fi
is "no copy from phone to phone" "$manifest" "dataExtractionRules"
key="$("$tools/apksigner" verify --print-certs "$apk" 2>/dev/null | sed -n -E 's/.*certificate SHA-256 digest: ([0-9a-f]+).*/\1/p' | head -1 | tr 'a-f' 'A-F' | sed -E 's/(..)/\1:/g; s/:$//')"
if [ "${3:-}" = any-key ]; then echo "     signed with $key, not compared"
else is "the site's links are bound to this key ($key)" "$(cat "$root/.well-known/assetlinks.json")" "$key"; fi
exit "$bad"
