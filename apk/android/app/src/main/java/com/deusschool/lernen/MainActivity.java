package com.deusschool.lernen;

import android.content.Intent;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.content.ContextCompat;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    /** The launch screen goes when the page has drawn something (DeusScreen.ready), at the latest after this time. */
    private static final long LAUNCH_MAX_MS = 2500;
    /** Our background lies over the page while it loads: the page is light until its script knows the chosen theme. */
    private static final long COVER_MAX_MS = 10_000;
    private View cover;
    private static long goneAt = 0;   // when the page's own process ended last (startAgain)
    private boolean drawn = false;
    private boolean created = false;
    private boolean started = false;   // the web app itself has drawn something: from now on it hears «deusopen»
    /** Somebody is in the app right now: the evening reminder waits (TodayReminder). */
    static volatile boolean front = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this).setKeepOnScreenCondition(() -> !drawn);
        // up to Android 11 it can only be as light or dark as the phone; with the other theme chosen in the app it goes at once
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S && DeusScreenPlugin.savedBackground(this) != ContextCompat.getColor(this, R.color.deus_background)) drawn = true;
        new Handler(Looper.getMainLooper()).postDelayed(() -> drawn = true, LAUNCH_MAX_MS);
        registerPlugin(DeusScreenPlugin.class);   // the app's own native part (no-screenshot tasks, back button, links)
        registerPlugin(DeusTodayPlugin.class);    // the evening reminder and the widget
        super.onCreate(savedInstanceState);
        if (bridge == null) {   // no WebView on this phone at all: res/layout/no_webview.xml says what to do
            pageDrawn();
            View button = findViewById(R.id.webview_get);
            if (button != null) button.setOnClickListener((view) -> DeusScreenPlugin.openOutside(this, Uri.parse(DeusScreenPlugin.WEBVIEW_IN_PLAY)));
            return;
        }
        // Behind the page: the web app's last background (its own light/dark theme), so a dark app doesn't flash
        // cream while the page loads (DeusScreen.setBackground keeps it).
        paint();
        cover = new View(this);
        cover.setBackgroundColor(DeusScreenPlugin.savedBackground(this));
        addContentView(cover, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        new Handler(Looper.getMainLooper()).postDelayed(this::uncover, COVER_MAX_MS);
        followFontSize(getResources().getConfiguration());
        bridge.getWebView().setWebChromeClient(new DeusChrome(bridge));
        bridge.addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView web) {   // the app itself says when it has drawn; the pages inside the APK don't
                if (!String.valueOf(web.getUrl()).startsWith(bridge.getAppUrl())) pageDrawn();
            }

            @Override
            public boolean onRenderProcessGone(WebView web, RenderProcessGoneDetail detail) {
                return startAgain();
            }
        });
        // The back button goes to the web app ("deusback", app/platform.js back.onAndroid): one screen back there,
        // and only on the home screen does the app go to the background (DeusScreen.toBackground).
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                // the page for «no internet» and a web app that hasn't started can't answer: then back simply leaves
                String url = String.valueOf(bridge.getWebView().getUrl());
                if (!url.startsWith(bridge.getAppUrl())) moveTaskToBack(true);
                else bridge.eval("Boolean(window.DEUS_PLATFORM && window.Capacitor && window.Capacitor.triggerEvent)", (there) -> {
                    if ("true".equals(there)) bridge.triggerWindowJSEvent("deusback");
                    else moveTaskToBack(true);
                });
            }
        });
        String wish = wish(getIntent());
        if (!wish.isEmpty() && savedInstanceState == null) bridge.getWebView().loadUrl(bridge.getAppUrl() + "?" + wish);
        created = true;
    }

    void pageDrawn() {
        drawn = true;
        uncover();
    }

    /** The web app is there (DeusScreen.ready). */
    void pageStarted() {
        started = true;
        pageDrawn();
    }

    @Override
    public void onResume() {
        super.onResume();
        front = true;
    }

    @Override
    public void onPause() {
        front = false;
        super.onPause();
    }

    /** The page has its colours (DeusScreen.setBackground): the cover goes as soon as they are on the glass. */
    void coloursSet() {
        if (cover == null) return;
        bridge.getWebView().postVisualStateCallback(0, new WebView.VisualStateCallback() {
            @Override
            public void onComplete(long id) {
                uncover();
            }
        });
    }

    private void uncover() {
        if (cover != null && cover.getParent() instanceof ViewGroup) ((ViewGroup) cover.getParent()).removeView(cover);
        cover = null;
    }

    private void paint() {
        DeusScreenPlugin.paint(this, bridge != null ? bridge.getWebView() : null, DeusScreenPlugin.savedBackground(this));
    }

    // ---- where the app was asked to open

    /** The section a link (https://deus-school.com/app/?open=wk) or one of the icon's shortcuts leads to, or null.
     *  The web app knows the names (openPath in app.js) and stays where it is for one it doesn't know. */
    static String section(Intent intent) {
        if (intent == null) return null;
        String open = intent.getStringExtra("open");
        Uri link = intent.getData();
        if (open == null && link != null && link.isHierarchical()) open = link.getQueryParameter("open");
        return open != null && open.matches("[a-z]{2,16}") ? open : null;
    }

    /** The same for the address of the page: «open=wk», from the reminder or the widget «open=wk&src=nudge». The page keeps
     *  `src` for the count of who comes from where. */
    private static String wish(Intent intent) {
        String open = section(intent), src = source(intent);
        return (open == null ? "" : "open=" + open) + (open == null || src == null ? "" : "&") + (src == null ? "" : "src=" + src);
    }

    /** "nudge": the evening reminder, "widget": the fire on the home screen (TodayReminder.opening), or null. */
    private static String source(Intent intent) {
        String src = intent == null ? null : intent.getStringExtra("src");
        return "nudge".equals(src) || "widget".equals(src) ? src : null;
    }

    /** The app is open already: the page goes there itself, without loading again. Unless Android had closed it in the background
     *  and it is only just starting: then nobody would hear the event, and the page is loaded with the wish in its address. */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        String open = section(intent), src = source(intent);
        if (!created || open == null) return;
        if (started) bridge.triggerWindowJSEvent("deusopen", "{\"open\":\"" + open + "\"" + (src == null ? "" : ",\"src\":\"" + src + "\"") + "}");
        else bridge.getWebView().loadUrl(bridge.getAppUrl() + "?" + wish(intent));
    }

    // ---- the page's own process is gone

    /** Android took its memory while the app was in the background, or it crashed. Left alone, Android would close the
     *  whole app; so the page is loaded again, and the web app opens where the student was. Twice within ten seconds
     *  is no bad luck any more: then the app may close, instead of starting over for ever. */
    private boolean startAgain() {
        long now = SystemClock.elapsedRealtime();
        boolean once = goneAt == 0 || now - goneAt > 10_000;
        goneAt = now;
        if (once) new Handler(Looper.getMainLooper()).post(this::recreate);
        return once;
    }

    // ---- the phone's settings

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

    /** A new font size, the phone turned or dark at night while the app is open: the page stays where it is (an
     *  exercise isn't lost to a reload). Capacitor paints the theme's own background then; ours comes back after it. */
    @Override
    public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        followFontSize(config);
        if (bridge != null) bridge.getWebView().post(this::paint);
    }
}
