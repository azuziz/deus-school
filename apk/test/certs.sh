#!/usr/bin/env bash
# Certificates for the emulator test, made fresh in every run: apk/test/certs.sh <folder>
# The test plays deus-school.com and the bot itself (world.mjs), so the app must accept that computer's certificate.
# Only the test build does: this writes the throwaway authority into apk/android/app/src/debug/, which is git-ignored
# and never part of a release build. No phone trusts it, and it runs out after two weeks (the steps about the reminder set
# the phone's clock some days ahead).
set -euo pipefail

out="${1:?which folder}"
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
host() { sed -n -E "s#.*$1: \"https://([^/\"]+).*#\1#p" "$root/app/config.js" | head -1; }
api="$(host api)"; files="$(host files)"
[ -n "$api" ] && [ -n "$files" ] || { echo "no addresses in app/config.js"; exit 1; }

mkdir -p "$out" && cd "$out"
openssl req -x509 -newkey rsa:2048 -nodes -days 14 -keyout ca.key -out ca.crt -subj "/CN=DEUS emulator test (throwaway)" \
  -addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,keyCertSign,cRLSign" 2>/dev/null
openssl req -newkey rsa:2048 -nodes -keyout server.key -out server.csr -subj "/CN=deus-school.com" 2>/dev/null
cat > server.ext <<EXT
basicConstraints=CA:FALSE
keyUsage=critical,digitalSignature,keyEncipherment
extendedKeyUsage=serverAuth
subjectAltName=DNS:deus-school.com,DNS:$api,DNS:$files
EXT
openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial -days 14 -extfile server.ext -out server.crt 2>/dev/null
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
        <activity android:name=".TodaySheet" android:exported="true" android:theme="@style/AppTheme.NoActionBar" />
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
# ... and all pictures of the widget on one sheet, drawn by Android from the real layouts: light on the left, dark on the right
cat > "$debug/java/com/deusschool/lernen/TodaySheet.java" <<'JAVA'
package com.deusschool.lernen;

import android.app.Activity;
import android.content.Context;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.os.Bundle;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import java.io.File;
import java.io.FileOutputStream;
import org.json.JSONObject;

public class TodaySheet extends Activity {
    /** What the app says, the small one's size and the wide one's (dp). The last ones: a long streak, and the smallest a launcher makes,
     *  where the words are only there as long as each of them has room. */
    private static final Object[][] ROWS = {
        { "done", 9, 150, 150, 320 }, { "yet", 9, 150, 150, 320 }, { "over", 0, 150, 150, 320 }, { "out", 0, 150, 150, 320 }, { "done", 365, 150, 150, 320 }, { "yet", 128, 110, 110, 250 }, { "yet", 12, 110, 110, 230 },
    };

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        String lang = getIntent().getStringExtra("lang");
        float font = getIntent().getFloatExtra("font", 1);
        LinearLayout sheet = new LinearLayout(this);
        for (int night : new int[] { Configuration.UI_MODE_NIGHT_NO, Configuration.UI_MODE_NIGHT_YES }) {
            Configuration own = new Configuration(getResources().getConfiguration());
            own.uiMode = (own.uiMode & ~Configuration.UI_MODE_NIGHT_MASK) | night;
            own.fontScale = font;
            LinearLayout column = new LinearLayout(this);
            column.setOrientation(LinearLayout.VERTICAL);
            column.setBackgroundColor(night == Configuration.UI_MODE_NIGHT_NO ? 0xFF9DB2C2 : 0xFF2F3A44);
            column.setPadding(px(8), px(8), px(8), px(8));
            for (Object[] row : ROWS) column.addView(row(createConfigurationContext(own), lang, row));
            column.addView(previews(createConfigurationContext(own)));
            sheet.addView(column);
        }
        int any = View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED);
        sheet.measure(any, any);
        sheet.layout(0, 0, sheet.getMeasuredWidth(), sheet.getMeasuredHeight());
        Bitmap picture = Bitmap.createBitmap(sheet.getWidth(), sheet.getHeight(), Bitmap.Config.ARGB_8888);
        sheet.draw(new Canvas(picture));
        File file = new File(getFilesDir(), "sheet-" + lang + "-" + font + ".png");
        try (FileOutputStream out = new FileOutputStream(file)) {
            picture.compress(Bitmap.CompressFormat.PNG, 100, out);
        } catch (java.io.IOException e) {
            throw new IllegalStateException(e);
        }
        file.renameTo(new File(file.getPath() + ".done"));
        finish();
    }

    private View row(Context light, String lang, Object[] row) {
        LinearLayout both = new LinearLayout(this);
        long now = 1798200000L;   // 25 December 2026, 12:00 UTC
        Today today = new Today();
        try {
            if (!row[0].equals("out")) today.told(new JSONObject("{\"ticket\":\"x\",\"lang\":\"" + lang + "\",\"next\":{\"open\":\"wk\",\"text\":\"Wortkiste · Lektion 6\"},\"day\":{\"date\":\"2026-12-25\",\"done\":"
                + row[0].equals("done") + ",\"streak\":" + row[1] + "}}"), now);
        } catch (org.json.JSONException e) {
            throw new IllegalStateException(e);
        }
        today.lang = lang;
        for (boolean wide : new boolean[] { false, true }) {
            FrameLayout place = new FrameLayout(this);
            place.addView(TodayWidget.picture(light, today, (int) row[wide ? 4 : 2], (int) row[3], now).apply(light, place));
            LinearLayout.LayoutParams size = new LinearLayout.LayoutParams(px((int) row[wide ? 4 : 2]), px((int) row[3]));
            size.setMargins(px(6), px(6), px(6), px(6));
            both.addView(place, size);
        }
        return both;
    }

    /** The picture in the phone's list of widgets: up to Android 11, from Android 12 on, and what is there before the first drawing. */
    private View previews(Context light) {
        LinearLayout all = new LinearLayout(this);
        android.widget.ImageView old = new android.widget.ImageView(light);
        old.setImageDrawable(light.getDrawable(R.drawable.today_preview));
        LinearLayout.LayoutParams size = new LinearLayout.LayoutParams(px(150), px(150));
        size.setMargins(px(6), px(6), px(6), px(6));
        all.addView(old, size);
        for (int layout : new int[] { R.layout.today_small, R.layout.today_start }) all.addView(android.view.LayoutInflater.from(light).inflate(layout, all, false), size);
        return all;
    }

    private int px(int dp) {
        return Math.round(dp * getResources().getDisplayMetrics().density);
    }
}
JAVA
echo "test certificates for deus-school.com, $api, $files"
