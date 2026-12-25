package com.deusschool.lernen;

import android.Manifest;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * The evening reminder and the widget, as the page sees them (P.remind in app/platform.js):
 * - plan: how things stand, after every start, every exercise and every change of the choice. {api, ticket, lang, day, next, plan}.
 * - ask: Android's own question (from Android 13 on), and only from a tap in the app. {state: "granted" | "denied"}.
 * - state: may the phone show reminders, is there a widget, can the app put one on the home screen. {notifications, widget, pin}.
 * - pin: Android asks whether it shall put the widget on the home screen.
 * - clear: nobody is logged in here any more.
 * What happens with it is in TodayReminder and TodayWidget.
 */
@CapacitorPlugin(name = "DeusToday", permissions = @Permission(alias = DeusTodayPlugin.NOTIFICATIONS, strings = { Manifest.permission.POST_NOTIFICATIONS }))
public class DeusTodayPlugin extends Plugin {

    static final String NOTIFICATIONS = "notifications";

    @PluginMethod
    public void plan(PluginCall call) {
        TodayReminder.told(getContext(), call.getData());
        call.resolve();
    }

    @PluginMethod
    public void ask(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || getPermissionState(NOTIFICATIONS) == PermissionState.GRANTED) asked(call);
        else requestPermissionForAlias(NOTIFICATIONS, call, "asked");
    }

    @PermissionCallback
    private void asked(PluginCall call) {
        call.resolve(new JSObject().put("state", TodayReminder.allowed(getContext()) ? "granted" : "denied"));
    }

    @PluginMethod
    public void state(PluginCall call) {
        call.resolve(new JSObject().put(NOTIFICATIONS, TodayReminder.allowed(getContext())).put("widget", TodayWidget.there(getContext())).put("pin", TodayWidget.canPin(getContext())));
    }

    @PluginMethod
    public void pin(PluginCall call) {
        call.resolve(new JSObject().put("asked", TodayWidget.pin(getContext())));
    }

    @PluginMethod
    public void clear(PluginCall call) {
        TodayReminder.loggedOut(getContext());
        call.resolve();
    }
}
