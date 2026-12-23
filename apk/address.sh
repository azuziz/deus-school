#!/usr/bin/env bash
# Which page the app opens: apk/address.sh https://deus-school.com/app/ (the students' build; the files in the
# repository say /app-next/, the teacher's). Only our own site over https; the workflow runs it before a build.
set -euo pipefail
cd "$(dirname "$0")"
url="${1:?which address}"
case "$url" in https://deus-school.com/app/ | https://deus-school.com/app-next/) ;; *) echo "not our app: $url"; exit 1 ;; esac
path="${url#https://deus-school.com}"
sed -i -E "s#\"appStartPath\": \"/app(-next)?/\"#\"appStartPath\": \"$path\"#" capacitor.config.json
sed -i -E "s#https://deus-school.com/app(-next)?/#$url#g" www/index.html www/offline.html
grep -qF "\"appStartPath\": \"$path\"" capacitor.config.json
grep -qF '"url": "https://deus-school.com"' capacitor.config.json
grep -qF "var APP = \"$url\"" www/offline.html
grep -qF "$url" www/index.html
echo "the app opens $url"
