package com.deusschool.lernen;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.WindowManager;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/**
 * The app's own native part (app/platform.js):
 * - secure: tasks without screenshots (ROADMAP step 14). FLAG_SECURE blocks screenshots and screen recording and
 *   shows the app blank in the recent-apps list.
 * - toBackground: the back button on the app's first screen goes to the background, like any Android app.
 * - setBackground: the web app's background colour (its own light/dark theme). Kept, so the next start paints the
 *   same colour before the page is there (no cream flash in the dark theme).
 * - saveImage: a picture from the web app (the DEUS Sprechen certificate) into the phone's gallery,
 *   Pictures/DEUS Lernen; on Android 9 and older (no gallery write without a permission) the share sheet.
 */
@CapacitorPlugin(name = "DeusScreen")
public class DeusScreenPlugin extends Plugin {

    static final String PREFS = "deus";
    static final String BG = "bg";

    /** The last background colour the web app asked for, or the launch screen's (cream, dark at night). */
    static int savedBackground(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (prefs.contains(BG)) return prefs.getInt(BG, 0);
        return ContextCompat.getColor(context, R.color.deus_background);
    }

    /** Paints the window and the WebView behind the page. */
    static void paint(Activity activity, android.webkit.WebView webView, int color) {
        activity.getWindow().getDecorView().setBackgroundColor(color);
        if (webView != null) webView.setBackgroundColor(color);
    }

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

    @PluginMethod
    public void toBackground(PluginCall call) {
        Activity activity = getActivity();
        activity.runOnUiThread(() -> {
            activity.moveTaskToBack(true);
            call.resolve();
        });
    }

    @PluginMethod
    public void setBackground(PluginCall call) {
        int color;
        try {
            color = Color.parseColor(call.getString("color", ""));
        } catch (IllegalArgumentException e) {
            call.reject("bad colour");
            return;
        }
        Activity activity = getActivity();
        activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putInt(BG, color | 0xFF000000).apply();
        activity.runOnUiThread(() -> {
            paint(activity, bridge.getWebView(), color | 0xFF000000);
            call.resolve();
        });
    }

    @PluginMethod
    public void saveImage(PluginCall call) {
        String data = call.getString("data", "");
        String name = call.getString("name", "DEUS.png").replaceAll("[\\\\/:*?\"<>|]", "_");
        byte[] bytes;
        try {
            bytes = Base64.decode(data, Base64.DEFAULT);
        } catch (IllegalArgumentException e) {
            call.reject("bad data");
            return;
        }
        if (bytes.length == 0) {
            call.reject("empty");
            return;
        }
        Context context = getContext();
        try {
            JSObject result = new JSObject();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver resolver = context.getContentResolver();
                ContentValues values = new ContentValues();
                values.put(MediaStore.Images.Media.DISPLAY_NAME, name);
                values.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/DEUS Lernen");
                values.put(MediaStore.Images.Media.IS_PENDING, 1);
                Uri uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                if (uri == null) throw new IllegalStateException("no gallery");
                try (OutputStream out = resolver.openOutputStream(uri)) {
                    if (out == null) throw new IllegalStateException("no stream");
                    out.write(bytes);
                }
                values.clear();
                values.put(MediaStore.Images.Media.IS_PENDING, 0);
                resolver.update(uri, values, null, null);
                result.put("saved", true);
            } else {
                File file = new File(context.getCacheDir(), name);
                try (FileOutputStream out = new FileOutputStream(file)) {
                    out.write(bytes);
                }
                Uri uri = FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", file);
                Intent send = new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, uri)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                getActivity().startActivity(Intent.createChooser(send, null));
                result.put("shared", true);
            }
            call.resolve(result);
        } catch (Exception e) {
            call.reject("not saved");
        }
    }
}
