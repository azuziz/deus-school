package com.deusschool.lernen;

import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * How things stand today, as this phone knows it: is the fire burning, and is there a reminder to show. The widget and the
 * reminder live from this and from nothing else.
 *
 * Who hears what and when is the bot's business: it sends a list for the next days (`plan`), and here is only what follows from
 * the list, the clock and what was done on this phone. No Android in this file, so it is tested on a computer (src/test).
 *
 * All times are in seconds. A day is the bot's day: it begins and ends at 00:00 UTC (05:00 in Tashkent). Every `phone` is the time
 * on this phone's clock; when that clock is wrong, the bot's counts (clock()).
 */
final class Today {

    static final long HOUR = 60 * 60, DAY = 24 * HOUR;
    /** The widget of somebody who practises in Telegram asks the bot so often at most; nobody answered: again after an hour. */
    static final long ASK_EVERY = 6 * HOUR, ASK_AGAIN = HOUR;
    /** A clock that is wrong by less than this is right enough. */
    private static final long CLOCK_OFF = 5 * 60;

    /** Nobody is logged in; today's exercise is done; not yet; the streak is over (or never began). */
    enum Fire { OUT, DONE, YET, OVER }

    /** One reminder of the bot's list. `ask`: only if the bot says so again at that time (without internet Sophie writes). */
    static final class Reminder {
        final long at;
        final String text, open;
        final boolean ask;

        Reminder(long at, String text, String open, boolean ask) {
            this.at = at;
            this.text = text;
            this.open = open;
            this.ask = ask;
        }
    }

    // ---- as the bot or the app said it last
    String lang = "", open = "", next = "";
    private String api = "", ticket = "", date = "";
    private boolean done;
    private int streak, sparks;
    private List<Reminder> plan = new ArrayList<>();
    // ---- what happened on this phone: the days an exercise was done here, and a reminder was shown (or its time passed with the app open)
    private String here = "", shown = "";
    private long asked;     // when somebody told us last how things stand
    private long offset;    // the bot's clock minus this phone's, when that one is wrong
    int turn;               // counts what the app said: an answer to a question from before that is too old

    // ------------------------------------------------------------------ what is told

    /** The app says how things stand: after a start, after an exercise (also one without internet), after a change of the choice.
     *  Whoever has the app open needs no reminder any more for a time that has passed. */
    void told(JSONObject said, long phone) {
        JSONObject day = said.optJSONObject("day");
        if (day == null || !isDate(text(day, "date"))) return;
        if (!text(said, "ticket").equals(ticket)) here = shown = "";   // another log-in
        api = text(said, "api");
        ticket = text(said, "ticket");
        take(said, day);
        String today = date(clock(phone));
        // without internet the page only knows the phone's own day
        if (done && (date.equals(today) || date.equals(date(phone)))) date = here = today;
        if (passed(today, clock(phone)) != null) shown = today;
        asked = clock(phone);
        turn++;
    }

    /** The bot's answer to `today`. `server`: its own clock, 0 when it didn't say. False: the app has said something newer since
     *  the question (`turn` was another), so this answer doesn't count. */
    boolean answered(JSONObject remind, int turn, long server, long phone) {
        JSONObject day = remind.optJSONObject("day");
        if (turn != this.turn || day == null || !isDate(text(day, "date"))) return false;
        if (server > 0) setClock(server - phone, phone);
        String today = date(clock(phone));
        asked = clock(phone);
        if (here.equals(today) && !day.optBoolean("done")) {   // done here, and the result still waits on the phone: the bot can't know
            lang = text(remind, "lang");
            return true;
        }
        if (!text(remind, "ticket").isEmpty()) ticket = text(remind, "ticket");
        take(remind, day);
        return true;
    }

    /** Nobody answered: the widget tries again in an hour. */
    void unanswered(long phone) {
        asked = clock(phone) - ASK_EVERY + ASK_AGAIN;
    }

    /** Somebody has set the phone's clock: what we knew about it is worth nothing any more, and the bot is asked soon. */
    void clockSet() {
        offset = 0;
        asked = 0;
    }

    private void take(JSONObject said, JSONObject day) {
        JSONObject after = said.optJSONObject("next");
        lang = text(said, "lang");
        date = text(day, "date");
        done = day.optBoolean("done");
        streak = (int) whole(day, "streak");
        sparks = (int) whole(day, "sparks");
        open = text(after, "open");
        next = text(after, "text");
        plan = reminders(said.optJSONArray("plan"));
    }

    private static List<Reminder> reminders(JSONArray rows) {
        List<Reminder> plan = new ArrayList<>();
        for (int i = 0; rows != null && i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row != null && whole(row, "at") > 0 && !text(row, "text").isEmpty())
                plan.add(new Reminder(whole(row, "at"), text(row, "text"), text(row, "open"), row.optBoolean("ask")));
        }
        Collections.sort(plan, (a, b) -> Long.compare(a.at, b.at));
        return plan;
    }

    // ------------------------------------------------------------------ what the widget shows

    boolean out() {
        return date.isEmpty();
    }

    Fire fire(long phone) {
        if (out()) return Fire.OUT;
        String today = date(clock(phone));
        if (doneOn(today)) return Fire.DONE;
        // Days without an exercise up to yesterday. Of the days before `date` only the bot knows, and it said that the streak lives.
        long missed = Math.max(0, days(date, today) - (done ? 1 : 0));
        return streak > 0 && missed <= sparks ? Fire.YET : Fire.OVER;
    }

    int streak() {
        return streak;
    }

    /** When the widget has to look again: the day ends, or the bot may be asked again. In the phone's own time. */
    long lookAt(long phone) {
        long now = clock(phone), midnight = (now / DAY + 1) * DAY;
        return (address() == null ? midnight : Math.min(midnight, Math.max(now + ASK_AGAIN / 4, asked + ASK_EVERY))) - offset;
    }

    // ------------------------------------------------------------------ the reminder

    /** What is to be shown now, or null. `confirmed`: the bot has just said so. */
    Reminder due(long phone, boolean confirmed) {
        long now = clock(phone);
        String today = date(now);
        if (out() || quiet(today)) return null;
        Reminder row = passed(today, now);
        return row != null && (confirmed || !row.ask) ? row : null;
    }

    void shown(long phone) {
        shown = date(clock(phone));
    }

    /** The next reminder's time, in the phone's own time; 0: none. */
    long remindAt(long phone) {
        long now = clock(phone);
        for (Reminder row : plan) if (row.at > now && !quiet(date(row.at))) return row.at - offset;
        return 0;
    }

    /** When this day ends, in the phone's own time: then the sentence isn't true any more. */
    long endOfDay(long phone) {
        return (clock(phone) / DAY + 1) * DAY - offset;
    }

    /** No reminder on this day any more: an exercise is done, or there was one. */
    private boolean quiet(String day) {
        return doneOn(day) || shown.equals(day);
    }

    private boolean doneOn(String day) {
        return here.equals(day) || (done && date.equals(day));
    }

    private Reminder passed(String today, long now) {
        for (Reminder row : plan) if (row.at <= now && date(row.at).equals(today)) return row;
        return null;
    }

    // ------------------------------------------------------------------ the question to the bot

    /** Where to ask, or null: nobody is logged in, or the address isn't one of ours. */
    String address() {
        return out() || ticket.isEmpty() || !api.startsWith("https://") ? null : api + "today";
    }

    /** `can` false: this phone may not show a reminder, so Sophie writes. */
    String question(boolean can) {
        try {
            JSONObject body = new JSONObject().put("ticket", ticket);
            return (can ? body : body.put("can", false)).toString();
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Is it time to ask: a reminder is due, or there is a widget and nobody has told us anything for six hours. */
    boolean asks(long phone, boolean widget) {
        if (address() == null) return false;
        long now = clock(phone);
        String today = date(now);
        return (!quiet(today) && passed(today, now) != null) || (widget && (now >= asked + ASK_EVERY || now < asked - CLOCK_OFF));
    }

    /** The app came with an answer for another day than the one on this phone: its clock is wrong, or the answer is old. */
    boolean doubtful(long phone) {
        return address() != null && !date.equals(date(clock(phone)));
    }

    // ------------------------------------------------------------------ clock and days

    private long clock(long phone) {
        return phone + offset;
    }

    private void setClock(long off, long phone) {
        String before = date(clock(phone));
        offset = Math.abs(off) < CLOCK_OFF ? 0 : off;
        String today = date(clock(phone));
        // «today» stays today, whatever it is called now
        if (here.equals(before)) here = today;
        if (shown.equals(before)) shown = today;
    }

    static String date(long at) {
        return format().format(new Date(at * 1000));
    }

    private static boolean isDate(String day) {
        return day.matches("\\d{4}-\\d\\d-\\d\\d");
    }

    /** From one day to the other; 0 when one of them isn't a day. */
    private static long days(String from, String to) {
        try {
            return (format().parse(to).getTime() - format().parse(from).getTime()) / 1000 / DAY;
        } catch (ParseException e) {
            return 0;
        }
    }

    private static SimpleDateFormat format() {
        SimpleDateFormat format = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        format.setTimeZone(TimeZone.getTimeZone("UTC"));
        return format;
    }

    // ------------------------------------------------------------------ as it is kept on the phone

    String stored() {
        try {
            JSONArray rows = new JSONArray();
            for (Reminder row : plan) rows.put(new JSONObject().put("at", row.at).put("text", row.text).put("open", row.open).put("ask", row.ask));
            return new JSONObject().put("api", api).put("ticket", ticket).put("lang", lang).put("plan", rows)
                .put("day", new JSONObject().put("date", date).put("done", done).put("streak", streak).put("sparks", sparks))
                .put("next", new JSONObject().put("open", open).put("text", next))
                .put("here", here).put("shown", shown).put("asked", asked).put("offset", offset).put("turn", turn).toString();
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    /** What was kept; nothing, or something nobody can read: as if nobody were logged in. */
    static Today from(String stored) {
        Today today = new Today();
        try {
            JSONObject kept = new JSONObject(stored == null || stored.isEmpty() ? "{}" : stored), day = kept.optJSONObject("day");
            today.turn = (int) whole(kept, "turn");
            today.lang = text(kept, "lang");
            if (day == null || !isDate(text(day, "date"))) return today;
            today.api = text(kept, "api");
            today.ticket = text(kept, "ticket");
            today.take(kept, day);
            today.here = text(kept, "here");
            today.shown = text(kept, "shown");
            today.asked = whole(kept, "asked");
            today.offset = whole(kept, "offset");
        } catch (JSONException e) {
            return new Today();
        }
        return today;
    }

    /** Logged out: everything is forgotten but the language of the texts and the count (a question may still be on its way). */
    Today cleared() {
        Today empty = new Today();
        empty.lang = lang;
        empty.turn = turn + 1;
        return empty;
    }

    private static String text(JSONObject from, String key) {
        Object value = from == null ? null : from.opt(key);
        return value instanceof String ? (String) value : "";
    }

    private static long whole(JSONObject from, String key) {
        Object value = from.opt(key);
        return value instanceof Number ? ((Number) value).longValue() : 0;
    }
}
