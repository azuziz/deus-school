package com.deusschool.lernen;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.os.Build;
import android.os.SystemClock;
import android.util.Log;
import java.io.IOException;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Scanner;
import java.util.concurrent.FutureTask;
import java.util.concurrent.TimeUnit;
import org.json.JSONObject;

/**
 * The evening reminder, shown by the phone itself, and everything that happens while the app is closed. The rules are in
 * Today.java; here is what Android has to do with them.
 *
 * There is one alarm time for the next reminder and one for the widget, never more. An alarm, a restart of the phone, an update
 * of the app, a changed clock, a new widget: all go the same way (look): ask the bot if it is time for that, show a reminder that
 * is due, draw the widget, set the next alarms. No exact alarm, so Android may come some minutes later, and no service but the
 * few seconds of Question.
 */
public class TodayReminder extends BroadcastReceiver {

    private static final String KEPT = "deus.today";       // what Today knows, on the phone
    private static final String CHANNEL = "today";
    private static final int NOTE = 1;                     // one notification: a new one takes the place of the old one
    private static final int ANSWER_MS = 5000, CONNECT_MS = 2000, AGAIN_MS = 700;
    private static final long WINDOW_MS = 10 * 60 * 1000;
    /** The app is open at the reminder's time: it looks again so much later (seconds). Perhaps it isn't needed by then. */
    private static final long LATER = 15 * 60;
    /** The same minute twice: the first is on time but waits while the phone sleeps deeply, the second one doesn't, and may be up
     *  to an hour late. Whichever comes first sets both anew. */
    private static final String REMIND = "com.deusschool.lernen.REMIND", REMIND_ASLEEP = "com.deusschool.lernen.REMIND_ASLEEP";
    /** For the widget: midnight, or the six hours are over. It doesn't wake the phone. */
    private static final String LOOK = "com.deusschool.lernen.LOOK";
    /** The question was handed over to a job (handedOver) and nothing came of it for ten minutes: then without the job. */
    private static final String ALONE = "com.deusschool.lernen.ALONE";
    private static final long ALONE_AFTER = 10 * 60;
    private static final int JOB = 1;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (Intent.ACTION_TIME_CHANGED.equals(intent.getAction())) {
            synchronized (TodayReminder.class) {
                Today today = today(context);
                today.clockSet();
                keep(context, today);
            }
        }
        if (ALONE.equals(intent.getAction()) || !handedOver(context.getApplicationContext())) look(context, false, goAsync());
    }

    /** Android 12 and newer wake the app for an alarm, but give it no internet while the phone sleeps or saves its battery. A short
     *  job of the kind «expedited» has it. So the job asks the bot, and does everything else that follows from the answer. */
    private static boolean handedOver(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return false;
        synchronized (TodayReminder.class) {
            Today today = today(context);
            if (!today.asks(now(), TodayWidget.there(context))) return false;
            try {
                JobScheduler jobs = context.getSystemService(JobScheduler.class);
                JobInfo job = new JobInfo.Builder(JOB, new ComponentName(context, Question.class)).setExpedited(true).build();
                if (jobs.getPendingJob(JOB) == null && jobs.schedule(job) != JobScheduler.RESULT_SUCCESS) return false;
            } catch (RuntimeException e) {
                Log.w("DEUS", "today", e);
                return false;   // then the alarm asks by itself, as on an older Android
            }
            TodayWidget.draw(context, today);   // midnight doesn't wait for an answer
            alarm(context, ALONE, now() + ALONE_AFTER);
            return true;
        }
    }

    public static class Question extends JobService {
        @Override
        public boolean onStartJob(JobParameters job) {
            Context app = getApplicationContext();
            new Thread(() -> {
                try {
                    look(app, false);
                } catch (RuntimeException e) {
                    Log.w("DEUS", "today", e);
                } finally {
                    jobFinished(job, false);
                }
            }).start();
            return true;
        }

        @Override
        public boolean onStopJob(JobParameters job) {
            return false;   // it ends by itself after five seconds
        }
    }

    // ------------------------------------------------------------------ what the app says (DeusTodayPlugin)

    static void told(Context context, JSONObject said) {
        boolean doubt;
        synchronized (TodayReminder.class) {
            Today today = today(context);
            today.told(said, now());
            settle(context, today, false);
            doubt = today.doubtful(now());
        }
        if (doubt) look(context, true, null);
    }

    static void loggedOut(Context context) {
        synchronized (TodayReminder.class) {
            settle(context, today(context).cleared(), false);
        }
    }

    // ------------------------------------------------------------------ the one way everything goes

    /** Looks how things stand and does what follows from it; the question may take five seconds, so never on the main thread.
     *  `doubt`: ask the bot in any case. `result`: Android keeps the phone awake until this is finished. */
    static void look(Context context, boolean doubt, PendingResult result) {
        Context app = context.getApplicationContext();
        new Thread(() -> {
            try {
                look(app, doubt);
            } catch (RuntimeException e) {
                Log.w("DEUS", "today", e);
            } finally {
                if (result != null) result.finish();
            }
        }).start();
    }

    private static void look(Context context, boolean doubt) {
        Today before = today(context);
        boolean asks = doubt || before.asks(now(), TodayWidget.there(context));
        Answer answer = asks ? ask(before.address(), before.question(allowed(context))) : null;
        synchronized (TodayReminder.class) {
            Today today = today(context);   // the app may have said something in the meantime
            boolean sure = false;
            if (answer != null && answer.over) today = today.turn == before.turn ? today.cleared() : today;
            else if (answer != null) sure = today.answered(answer.remind, before.turn, answer.at, now());
            else if (asks) today.unanswered(now());
            settle(context, today, sure);
        }
    }

    /** The reminder, the widget and the next alarms, as things stand now. `sure`: the bot has just said so. */
    private static void settle(Context context, Today today, boolean sure) {
        long now = now();
        NotificationManager notes = context.getSystemService(NotificationManager.class);
        Today.Reminder due = today.due(now, sure);
        long next;
        if (due != null && MainActivity.front) {
            next = now + LATER;
        } else {
            if (due != null) {
                // not allowed: the bot has heard that with the question («can»), and Sophie writes
                if (allowed(context)) notes.notify(NOTE, notification(context, notes, today, due, now));
                today.shown(now);
            }
            next = today.remindAt(now);
        }
        Today.Fire fire = today.fire(now);
        if (fire == Today.Fire.DONE || fire == Today.Fire.OUT) notes.cancel(NOTE);
        keep(context, today);
        TodayWidget.draw(context, today);
        if (next > 0) channel(context, notes, today.lang);   // its name follows the app's language
        alarm(context, REMIND, next);
        alarm(context, REMIND_ASLEEP, next);
        alarm(context, LOOK, !today.out() && TodayWidget.there(context) ? today.lookAt(now) : 0);
        alarm(context, ALONE, 0);
    }

    private static void alarm(Context context, String action, long at) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        PendingIntent then = PendingIntent.getBroadcast(context, 0, new Intent(action, null, context, TodayReminder.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (at <= 0) alarms.cancel(then);
        else if (action.equals(REMIND_ASLEEP) || action.equals(ALONE)) alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at * 1000, then);
        else alarms.setWindow(action.equals(LOOK) ? AlarmManager.RTC : AlarmManager.RTC_WAKEUP, at * 1000, WINDOW_MS, then);
    }

    // ------------------------------------------------------------------ the notification

    /** May this phone show it? No, when the app may show nothing at all, or when somebody has switched off just this channel. */
    static boolean allowed(Context context) {
        NotificationManager notes = context.getSystemService(NotificationManager.class);
        if (!notes.areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true;
        NotificationChannel channel = notes.getNotificationChannel(CHANNEL);
        return channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    private static void channel(Context context, NotificationManager notes, String lang) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        notes.createNotificationChannel(new NotificationChannel(CHANNEL, speaking(context, lang).getString(R.string.today_channel), NotificationManager.IMPORTANCE_DEFAULT));
    }

    /** The bot's sentence and nothing else: Android writes the app's name above it. It goes at the end of the day, when it isn't true any more. */
    private static Notification notification(Context context, NotificationManager notes, Today today, Today.Reminder due, long now) {
        channel(context, notes, today.lang);
        Notification.Builder note = Build.VERSION.SDK_INT < Build.VERSION_CODES.O ? new Notification.Builder(context)
            : new Notification.Builder(context, CHANNEL).setTimeoutAfter((today.endOfDay(now) - now) * 1000);
        return note.setSmallIcon(R.drawable.ic_today).setColor(context.getColor(R.color.today_gold))
            .setContentText(due.text).setStyle(new Notification.BigTextStyle().bigText(due.text))
            .setCategory(Notification.CATEGORY_REMINDER).setShowWhen(true).setAutoCancel(true)
            .setContentIntent(opening(context, due.open, "nudge")).build();
    }

    /** A tap opens the app at `open`, like a shortcut of its icon (MainActivity.section). `src`: where the tap was, "nudge" or
     *  "widget"; for the reminder the page leaves an exercise alone that is still open. */
    static PendingIntent opening(Context context, String open, String src) {
        Intent app = new Intent(src, null, context, MainActivity.class).putExtra("open", open).putExtra("src", src).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(context, 0, app, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    // ------------------------------------------------------------------ the question to the bot

    /** How things stand, or that this log-in is over. `at`: the bot's own clock. */
    private static final class Answer {
        final boolean over;
        final JSONObject remind;
        final long at;

        Answer(boolean over, JSONObject remind, long at) {
            this.over = over;
            this.remind = remind;
            this.at = at;
        }
    }

    /** Null: no internet, no answer within five seconds, or one that nobody can read. A phone that was just woken from its deep
     *  sleep gives us the internet a moment after this has begun, and one that has just started even later: so it tries again
     *  until the five seconds are over. */
    private static Answer ask(String address, String question) {
        if (address == null) return null;
        long end = SystemClock.elapsedRealtime() + ANSWER_MS;
        FutureTask<Answer> answer = new FutureTask<>(() -> {
            while (true) {
                try {
                    return post(address, question);
                } catch (IOException e) {
                    if (SystemClock.elapsedRealtime() + AGAIN_MS >= end) throw e;
                    Thread.sleep(AGAIN_MS);
                }
            }
        });
        new Thread(answer).start();   // looking up the address has no time limit of its own
        try {
            return answer.get(ANSWER_MS, TimeUnit.MILLISECONDS);
        } catch (Exception e) {
            return null;
        }
    }

    private static Answer post(String address, String question) throws Exception {
        HttpURLConnection line = (HttpURLConnection) new URL(address).openConnection();
        try {
            line.setConnectTimeout(CONNECT_MS);
            line.setReadTimeout(ANSWER_MS);
            line.setInstanceFollowRedirects(false);   // the ticket goes to this address only
            line.setUseCaches(false);
            line.setDoOutput(true);
            line.setRequestProperty("Content-Type", "text/plain;charset=UTF-8");
            byte[] body = question.getBytes(StandardCharsets.UTF_8);
            line.setFixedLengthStreamingMode(body.length);
            try (OutputStream out = line.getOutputStream()) {
                out.write(body);
            }
            int code = line.getResponseCode();
            if (code == HttpURLConnection.HTTP_GONE) return new Answer(true, null, 0);
            if (code != HttpURLConnection.HTTP_OK) return null;
            try (Scanner in = new Scanner(line.getInputStream(), "UTF-8").useDelimiter("\\A")) {
                return new Answer(false, new JSONObject(in.next()).getJSONObject("remind"), line.getDate() / 1000);
            }
        } finally {
            line.disconnect();
        }
    }

    // ------------------------------------------------------------------ small things

    static long now() {
        return System.currentTimeMillis() / 1000;
    }

    static Today today(Context context) {
        return Today.from(context.getSharedPreferences(KEPT, Context.MODE_PRIVATE).getString(KEPT, ""));
    }

    private static void keep(Context context, Today today) {
        context.getSharedPreferences(KEPT, Context.MODE_PRIVATE).edit().putString(KEPT, today.stored()).commit();   // not apply(): the app may be closed the next moment
    }

    /** Our texts in the language chosen in the app; the phone's own may be another. */
    static Context speaking(Context context, String lang) {
        if (lang.isEmpty()) return context;
        Configuration own = new Configuration(context.getResources().getConfiguration());
        own.setLocale(new Locale(lang));
        return context.createConfigurationContext(own);
    }
}
