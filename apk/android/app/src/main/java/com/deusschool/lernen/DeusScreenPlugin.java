package com.deusschool.lernen;

import android.app.Activity;
import android.content.ActivityNotFoundException;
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
import android.provider.Settings;
import android.util.Base64;
import android.view.WindowManager;
import android.webkit.WebSettings;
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
import java.util.List;

/**
 * The app's own native part (app/platform.js):
 * - secure: tasks without screenshots (ROADMAP step 14). FLAG_SECURE blocks screenshots and screen recording and
 *   shows the app blank in the recent-apps list.
 * - toBackground: the back button on the app's first screen goes to the background, like any Android app.
 * - setBackground: the web app's background colour (its own light/dark theme). Kept, so the next start paints the
 *   same colour before the page is there (no cream flash in the dark theme).
 * - saveImage: a picture from the web app (the DEUS Sprechen certificate) into the phone's gallery,
 *   Pictures/DEUS Lernen; on Android 9 and older (no gallery write without a permission) the share sheet.
 * - ready: the page has drawn something, the launch screen can go.
 * - awake: the screen stays on while a talk is being recorded.
 * - settings: this app's page in the phone's settings (a microphone that was refused).
 * - keep, kept: finished exercises that still wait for the internet, written to the phone at once. The WebView writes
 *   its own storage seconds later, and an app closed in between forgets them.
 * - links: what isn't the app itself opens in Telegram or in the browser (shouldOverrideLoad).
 */
@CapacitorPlugin(name = "DeusScreen")
public class DeusScreenPlugin extends Plugin {

    static final String PREFS = "deus";
    static final String KEPT = "deus.kept";
    static final String BG = "bg";
    /** Whether that colour was chosen in the app (light or dark for good) or just follows the phone. */
    static final String BG_FIXED = "bg_fixed";
    static final String WEBVIEW_IN_PLAY = "https://play.google.com/store/apps/details?id=com.google.android.webview";

    /** Before the page is there: the web app's own way of saying which app this is («DEUSLernenApp/1.0.12», read as
     *  P.shellVersion in platform.js). Builds before 1.0 of this plan all say «DEUSLernenApp/1». */
    @Override
    public void load() {
        try {
            String version = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0).versionName;
            WebSettings settings = bridge.getWebView().getSettings();
            settings.setUserAgentString(settings.getUserAgentString().replaceAll("DEUSLernenApp/\\S+", "DEUSLernenApp/" + version));
        } catch (Exception e) {
            // it stays «DEUSLernenApp/1»
        }
    }

    /** The colour behind the page: the one chosen in the app; without a choice the phone's own light or dark (it may
     *  have changed since the last start). */
    static int savedBackground(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (prefs.getBoolean(BG_FIXED, false)) return prefs.getInt(BG, 0);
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
        boolean fixed = Boolean.TRUE.equals(call.getBoolean("fixed", false));
        activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putInt(BG, color | 0xFF000000).putBoolean(BG_FIXED, fixed).apply();
        activity.runOnUiThread(() -> {
            paint(activity, bridge.getWebView(), color | 0xFF000000);
            if (activity instanceof MainActivity) ((MainActivity) activity).coloursSet();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {   // the next launch screen in the same light; 0: the phone's own
                boolean dark = Color.luminance(color) < 0.3f;
                activity.getSplashScreen().setSplashScreenTheme(!fixed ? 0 : dark ? R.style.AppTheme_Launch_Dark : R.style.AppTheme_Launch_Light);
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void ready(PluginCall call) {
        Activity activity = getActivity();
        activity.runOnUiThread(() -> {
            if (activity instanceof MainActivity) ((MainActivity) activity).pageStarted();
            call.resolve();
        });
    }

    @PluginMethod
    public void awake(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        Activity activity = getActivity();
        activity.runOnUiThread(() -> {
            if (on) activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            call.resolve();
        });
    }

    @PluginMethod
    public void settings(PluginCall call) {
        try {
            getActivity().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null)));
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("no settings");
        }
    }

    @PluginMethod
    public void keep(PluginCall call) {
        String key = call.getString("key"), value = call.getString("value");
        if (key == null) {
            call.reject("no key");
            return;
        }
        SharedPreferences.Editor editor = getContext().getSharedPreferences(KEPT, Context.MODE_PRIVATE).edit();
        if (value == null) editor.remove(key);
        else editor.putString(key, value);
        if (editor.commit()) call.resolve();   // not apply(): it must be on the phone now
        else call.reject("not written");
    }

    @PluginMethod
    public void kept(PluginCall call) {
        JSObject answer = new JSObject();
        answer.put("value", getContext().getSharedPreferences(KEPT, Context.MODE_PRIVATE).getString(call.getString("key", ""), ""));
        call.resolve(answer);
    }

    // ---- links

    /** Only the app's own page stays in here. Telegram's links open the Telegram app, everything else the browser -
     *  also the other pages of deus-school.com (courses, results, the download page): inside the app they would have no
     *  way back. Null leaves it to Capacitor (its own pages, data: and blob:). */
    @Override
    public Boolean shouldOverrideLoad(Uri url) {
        String scheme = String.valueOf(url.getScheme());
        if (scheme.equals("data") || scheme.equals("blob") || "localhost".equals(url.getHost())) return null;
        Uri app = Uri.parse(bridge.getAppUrl());
        String path = String.valueOf(url.getPath()), home = String.valueOf(app.getPath());
        if (scheme.equals(app.getScheme()) && app.getHost().equals(url.getHost()) && (path.equals(home) || path.equals(home + "index.html"))) return null;
        Uri telegram = telegramAddress(url);
        if (telegram == null || !openOutside(getActivity(), telegram)) openOutside(getActivity(), url);
        return true;
    }

    /** False when nothing on this phone can open it. */
    static boolean openOutside(Activity activity, Uri url) {
        try {
            activity.startActivity(new Intent(Intent.ACTION_VIEW, url).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return true;
        } catch (RuntimeException e) {   // no app for it, or one that doesn't let us
            return false;
        }
    }

    /** https://t.me/name?start=… as the address every Telegram app answers to; the browser would show a page with one
     *  more button in between. Null when the link isn't a plain one (then the https link itself is opened). */
    static Uri telegramAddress(Uri url) {
        if (!"https".equals(url.getScheme()) || !"t.me".equals(url.getHost())) return null;
        List<String> parts = url.getPathSegments();
        String query = url.getEncodedQuery();
        if (parts.size() == 2 && parts.get(0).equals("share") && parts.get(1).equals("url")) return Uri.parse("tg://msg_url?" + query);
        if (parts.size() != 1 || !parts.get(0).matches("[A-Za-z]\\w{3,31}")) return null;
        if (query != null && !query.matches("(start|text)=[^&]*")) return null;
        return Uri.parse("tg://resolve?domain=" + parts.get(0) + (query == null ? "" : "&" + query));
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
                File folder = new File(context.getCacheDir(), "shared");   // the only folder other apps may be given a file from
                if (!folder.isDirectory() && !folder.mkdirs()) throw new IllegalStateException("no folder");
                File file = new File(folder, name);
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
