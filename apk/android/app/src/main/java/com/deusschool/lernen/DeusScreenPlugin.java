package com.deusschool.lernen;

import android.app.Activity;
import android.view.WindowManager;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Tasks without screenshots (ROADMAP step 14): the web app calls DeusScreen.secure({on: true}) when such a task
 * opens and {on: false} when it leaves (app/platform.js secureScreen). FLAG_SECURE blocks screenshots and screen
 * recording and shows the app blank in the recent-apps list.
 */
@CapacitorPlugin(name = "DeusScreen")
public class DeusScreenPlugin extends Plugin {

    @PluginMethod
    public void secure(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        Activity activity = getActivity();
        activity.runOnUiThread(() -> {
            if (on) {
                activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            } else {
                activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            }
            call.resolve();
        });
    }
}
