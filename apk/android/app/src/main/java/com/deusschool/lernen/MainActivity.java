package com.deusschool.lernen;

import android.content.res.Configuration;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(DeusScreenPlugin.class);   // the app's own native part (no-screenshot tasks, back button)
        super.onCreate(savedInstanceState);
        // Behind the page: the web app's last background (its own light/dark theme), so a dark app doesn't flash
        // cream while the page loads (DeusScreen.setBackground keeps it).
        DeusScreenPlugin.paint(this, bridge != null ? bridge.getWebView() : null, DeusScreenPlugin.savedBackground(this));
        followFontSize(getResources().getConfiguration());
        // The back button goes to the web app ("deusback", app/platform.js back.onAndroid): one screen back there,
        // and only on the home screen does the app go to the background (DeusScreen.toBackground).
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (bridge != null) {
                    bridge.triggerWindowJSEvent("deusback");
                } else {
                    moveTaskToBack(true);
                }
            }
        });
    }

    /** Text follows the phone's font size up to 130 % (every screen is checked at that size); a bigger setting stops
     * at 130 %, where long words would start to break and cards to overlap, and a smaller one keeps the designed
     * 100 %. Without this the WebView takes any size, up to 200 % on Android 14. */
    static final int MAX_TEXT_ZOOM = 130;

    private void followFontSize(Configuration config) {
        WebView web = bridge != null ? bridge.getWebView() : null;
        if (web == null) return;
        int zoom = Math.max(100, Math.min(MAX_TEXT_ZOOM, Math.round(config.fontScale * 100)));
        if (web.getSettings().getTextZoom() == zoom) return;
        web.getSettings().setTextZoom(zoom);
        bridge.triggerWindowJSEvent("deusfont");   // the page fits its long words and titles again (app.js)
    }

    /** A new font size while the app is open: the page stays where it is (an exercise isn't lost to a reload). */
    @Override
    public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        followFontSize(config);
    }
}
