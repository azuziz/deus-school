package com.deusschool.lernen;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.res.Configuration;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;

/**
 * Today's fire on the home screen: small (the fire and the number) or wide (words and a button next to them). It only shows what
 * Today knows; a tap anywhere opens the app at the next exercise. Colours and sizes are in res/, light and dark follow the phone.
 */
public class TodayWidget extends AppWidgetProvider {

    /** The words grow with the phone's font size like the app's own, up to 130 %. */
    private static final float MAX_FONT = MainActivity.MAX_TEXT_ZOOM / 100f;
    /** Sizes of the words at 100 %, and what stands around them and never grows, all in dp and all from today_wide.xml: beside the words
     *  (edges and the gap to the fire), inside the button (its edges and the triangle), above and below (edges, gap, the button's edges).
     *  HIGH: two lines and the button's word on top of each other. */
    private static final int NUMBER = 40, TITLE = 18, NEXT = 14, GO = 15, FIRE = 56, BESIDE = 66, BUTTON = 54, AROUND = 44, HIGH = 65;

    /** A new widget, a restart of the phone, an update of the app: drawn at once, then the bot is asked if it is time for that. */
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        draw(context, TodayReminder.today(context));
        TodayReminder.look(context, false, goAsync());
    }

    /** Made wider or narrower. */
    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        draw(context, TodayReminder.today(context));
    }

    /** The last one is gone: no more alarms for it. */
    @Override
    public void onDisabled(Context context) {
        TodayReminder.look(context, false, goAsync());
    }

    static boolean there(Context context) {
        return ids(context).length > 0;
    }

    private static int[] ids(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);   // null on a phone without widgets
        return manager == null ? new int[0] : manager.getAppWidgetIds(new ComponentName(context, TodayWidget.class));
    }

    static void draw(Context context, Today today) {
        for (int id : ids(context)) {
            AppWidgetManager manager = AppWidgetManager.getInstance(context);
            Bundle size = manager.getAppWidgetOptions(id);
            boolean upright = context.getResources().getConfiguration().orientation != Configuration.ORIENTATION_LANDSCAPE;   // «max» is the height on a phone held upright
            int high = size.getInt(upright ? AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT : AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT);
            manager.updateAppWidget(id, picture(context, today, size.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), high, TodayReminder.now()));
        }
    }

    /** How large the words may be next to the fire: 1 is 100 %, at most the phone's own font size. 0: there is no room for them, then
     *  the widget shows just the fire and the number. No word may break or be cut, whatever the language and in none of the four
     *  states; so the widget also keeps its form when the state changes. */
    private static float room(Context words, String number, int width, int high, float font) {
        float beside = width - BESIDE - Math.max(FIRE, length(number, NUMBER));
        font = Math.min(font, (beside - BUTTON) / length(words.getString(R.string.today_go), GO));
        for (int title : new int[] { R.string.today_done, R.string.today_yet, R.string.today_over, R.string.today_out }) font = Math.min(font, beside / twoLines(words.getString(title)));
        if (high > 0) font = Math.min(font, (high - AROUND) / (float) HIGH);
        return font < 1 ? 0 : font;
    }

    /** The narrowest column in which this title takes two lines at most. */
    private static float twoLines(String title) {
        float least = length(title, TITLE);
        for (int gap = title.indexOf(' '); gap > 0; gap = title.indexOf(' ', gap + 1))
            least = Math.min(least, Math.max(length(title.substring(0, gap), TITLE), length(title.substring(gap + 1), TITLE)));
        return least;
    }

    /** So long is this text in bold letters of that size, in the phone's own font. */
    private static float length(String text, int size) {
        Paint paint = new Paint();
        paint.setTypeface(Typeface.DEFAULT_BOLD);
        paint.setTextSize(size * 10);   // measured ten times as large: small letters are rounded to whole points
        return paint.measureText(text) / 10 + 1;
    }

    /** `width`, `high`: the widget's size in dp, 0 when the launcher didn't say. */
    static RemoteViews picture(Context context, Today today, int width, int high, long now) {
        Today.Fire fire = today.fire(now);
        boolean out = fire == Today.Fire.OUT, done = fire == Today.Fire.DONE, lives = done || fire == Today.Fire.YET;
        Context words = TodayReminder.speaking(context, today.lang);
        String title = words.getString(out ? R.string.today_out : done ? R.string.today_done : lives ? R.string.today_yet : R.string.today_over);
        float font = room(words, lives ? String.valueOf(today.streak()) : "", width, high, Math.max(1, Math.min(MAX_FONT, context.getResources().getConfiguration().fontScale)));
        boolean wide = font > 0;
        RemoteViews views = new RemoteViews(context.getPackageName(), wide ? R.layout.today_wide : R.layout.today_small);
        views.setImageViewResource(R.id.today_fire, out ? R.drawable.today_logo : done ? R.drawable.today_fire : R.drawable.today_fire_pale);
        views.setViewVisibility(R.id.today_number, lives ? View.VISIBLE : View.GONE);
        views.setTextViewText(R.id.today_number, String.valueOf(today.streak()));
        if (wide) {
            views.setTextViewText(R.id.today_title, title);
            views.setTextViewTextSize(R.id.today_title, TypedValue.COMPLEX_UNIT_DIP, TITLE * font);
            views.setTextViewText(R.id.today_next, today.next);
            views.setTextViewTextSize(R.id.today_next, TypedValue.COMPLEX_UNIT_DIP, NEXT * font);
            views.setViewVisibility(R.id.today_next, done && !today.next.isEmpty() ? View.VISIBLE : View.GONE);
            views.setTextViewText(R.id.today_go, words.getString(R.string.today_go));
            views.setTextViewTextSize(R.id.today_go, TypedValue.COMPLEX_UNIT_DIP, GO * font);
            views.setViewVisibility(R.id.today_go, out || done ? View.GONE : View.VISIBLE);
        }
        // for somebody who hears the screen instead of seeing it
        views.setContentDescription(android.R.id.background, "DEUS Lernen. " + (lives ? "🔥 " + today.streak() + ". " : "") + title);
        views.setOnClickPendingIntent(android.R.id.background, TodayReminder.opening(context, today.open, "widget"));
        return views;
    }

    // ---- «Widget for the home screen» in the app's settings

    static boolean canPin(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && manager != null && manager.isRequestPinAppWidgetSupported();
    }

    /** Android shows its own question with the widget as it looks now. False: it can't be asked on this phone. */
    static boolean pin(Context context) {
        if (!canPin(context) || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false;
        Bundle look = new Bundle();
        look.putParcelable(AppWidgetManager.EXTRA_APPWIDGET_PREVIEW, picture(context, TodayReminder.today(context), 0, 0, TodayReminder.now()));
        return AppWidgetManager.getInstance(context).requestPinAppWidget(new ComponentName(context, TodayWidget.class), look, null);
    }
}
