#!/usr/bin/env bash
# Certificates for the emulator test, made fresh in every run: apk/test/certs.sh <folder>
# The test plays deus-school.com and the bot itself (world.mjs), so the app must accept that computer's certificate.
# Only the test build does: this writes the throwaway authority into apk/android/app/src/debug/, which is git-ignored
# and never part of a release build. No phone trusts it, and it runs out after three days.
set -euo pipefail

out="${1:?which folder}"
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
host() { sed -n -E "s#.*$1: \"https://([^/\"]+).*#\1#p" "$root/app/config.js" | head -1; }
api="$(host api)"; files="$(host files)"
[ -n "$api" ] && [ -n "$files" ] || { echo "no addresses in app/config.js"; exit 1; }

mkdir -p "$out" && cd "$out"
openssl req -x509 -newkey rsa:2048 -nodes -days 3 -keyout ca.key -out ca.crt -subj "/CN=DEUS emulator test (throwaway)" \
  -addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,keyCertSign,cRLSign" 2>/dev/null
openssl req -newkey rsa:2048 -nodes -keyout server.key -out server.csr -subj "/CN=deus-school.com" 2>/dev/null
cat > server.ext <<EXT
basicConstraints=CA:FALSE
keyUsage=critical,digitalSignature,keyEncipherment
extendedKeyUsage=serverAuth
subjectAltName=DNS:deus-school.com,DNS:$api,DNS:$files
EXT
openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial -days 3 -extfile server.ext -out server.crt 2>/dev/null
rm -f ca.key server.csr server.ext ca.srl   # nobody can sign anything else with it

debug="$root/apk/android/app/src/debug"
mkdir -p "$debug/res/raw" "$debug/res/xml"
cp ca.crt "$debug/res/raw/test_ca.crt"
cat > "$debug/res/xml/network_security_config.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <debug-overrides>
        <trust-anchors>
            <certificates src="@raw/test_ca" />
            <certificates src="system" />
        </trust-anchors>
    </debug-overrides>
</network-security-config>
XML
# ... and a stand-in for the Telegram app: the walk switches it on, and it shows which link it was given
cat > "$debug/AndroidManifest.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application android:networkSecurityConfig="@xml/network_security_config">
        <activity android:name=".TelegramStandIn" android:enabled="false" android:exported="true" android:launchMode="singleInstance" android:taskAffinity="test.telegram" android:label="Telegram (stand-in)">
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="tg" />
            </intent-filter>
        </activity>
    </application>
</manifest>
XML
mkdir -p "$debug/java/com/deusschool/lernen"
cat > "$debug/java/com/deusschool/lernen/TelegramStandIn.java" <<'JAVA'
package com.deusschool.lernen;

public class TelegramStandIn extends android.app.Activity {
    @Override
    protected void onCreate(android.os.Bundle state) {
        super.onCreate(state);
        android.widget.TextView text = new android.widget.TextView(this);
        text.setTextSize(18);
        text.setPadding(48, 240, 48, 48);
        text.setText("Stand-in for the Telegram app (emulator test)\n\n" + getIntent().getData());
        setContentView(text);
    }
}
JAVA
echo "test certificates for deus-school.com, $api, $files"
