package com.deusschool.lernen;

import android.os.Bundle;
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
}
