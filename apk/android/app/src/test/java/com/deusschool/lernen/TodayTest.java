package com.deusschool.lernen;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.json.JSONArray;
import org.json.JSONException;   // a checked one on Android
import org.json.JSONObject;
import org.junit.Test;

/** The rules of the widget and the reminder, without a phone. The person and the sentences are made up. */
public class TodayTest {

    private static final long DAY = Today.DAY, HOUR = Today.HOUR, MINUTE = 60;
    /** 25 December 2026, 00:00 UTC. */
    private static final long MIDNIGHT = 1798156800L;
    /** Noon, and the reminder's time on every day: 17:00 UTC. */
    private static final long NOON = MIDNIGHT + 12 * HOUR, EVENING = MIDNIGHT + 17 * HOUR;

    // ---- what the bot and the app say

    private static JSONObject day(String date, boolean done, int streak, int sparks) throws JSONException {
        return new JSONObject().put("date", date).put("done", done).put("streak", streak).put("sparks", sparks).put("until", 0);
    }

    /** One a day from today on; «ask» from the fourth on, as the bot does it. */
    private static JSONArray list(int from) throws JSONException {
        JSONArray plan = new JSONArray();
        for (int i = from; i < 8; i++) {
            JSONObject row = new JSONObject().put("at", EVENING + i * DAY).put("kind", "nudge").put("text", "day " + i).put("open", "wk");
            plan.put(i >= 3 ? row.put("ask", true) : row);
        }
        return plan;
    }

    private static JSONObject said(JSONObject day, JSONArray plan) throws JSONException {
        return new JSONObject().put("api", "https://bot.example/app/").put("ticket", "ticket-1").put("lang", "ru").put("day", day).put("plan", plan)
            .put("next", new JSONObject().put("open", "wk").put("text", "Wortkiste · Lektion 6"));
    }

    private static Today notYet() throws JSONException {
        Today today = new Today();
        today.told(said(day("2026-12-25", false, 9, 0), list(0)), NOON);
        return today;
    }

    private static Today done() throws JSONException {
        Today today = new Today();
        today.told(said(day("2026-12-25", true, 10, 0), list(1)), NOON);
        return today;
    }

    /** The same after the app was closed: written to the phone and read again. */
    private static Today again(Today today) {
        return Today.from(today.stored());
    }

    // ---- the widget's four states

    @Test
    public void nobodyIsLoggedIn() throws JSONException {
        for (Today today : new Today[] {new Today(), Today.from(null), Today.from(""), Today.from("{}"), Today.from("not json"), Today.from("{\"day\":7}"), notYet().cleared(), again(notYet().cleared())}) {
            assertTrue(today.out());
            assertEquals(Today.Fire.OUT, today.fire(NOON));
            assertNull(today.due(EVENING, true));
            assertNull(today.address());
            assertEquals(0, today.remindAt(NOON));
            assertFalse(today.asks(EVENING, true));
        }
        assertEquals("the widget goes on in the app's language", "ru", again(notYet().cleared()).lang);
        assertFalse("and nothing else is left on the phone", notYet().cleared().stored().matches("(?s).*(ticket-1|bot\\.example|day \\d|Wortkiste).*"));
    }

    @Test
    public void notYetThenDone() throws JSONException {
        Today today = notYet();
        assertEquals(Today.Fire.YET, today.fire(NOON));
        assertEquals(9, today.streak());
        assertEquals("wk", today.open);
        assertEquals("Wortkiste · Lektion 6", today.next);
        today.told(said(day("2026-12-25", true, 10, 0), list(1)), NOON + HOUR);
        assertEquals(Today.Fire.DONE, today.fire(NOON + HOUR));
        assertEquals(10, today.streak());
    }

    @Test
    public void doneTodayIsNotYetFromMidnightOnWithoutAnybodyTellingIt() throws JSONException {
        Today today = again(done());
        assertEquals(Today.Fire.DONE, today.fire(MIDNIGHT + DAY - 1));
        assertEquals(Today.Fire.YET, today.fire(MIDNIGHT + DAY));
        assertEquals(10, today.streak());
        assertEquals("the widget looks again after six hours", NOON + 6 * HOUR, today.lookAt(NOON + MINUTE));
        assertEquals("a look that is overdue comes soon", MIDNIGHT + 20 * HOUR + 15 * MINUTE, today.lookAt(MIDNIGHT + 20 * HOUR));
        today.told(said(day("2026-12-25", true, 10, 0), list(1)), MIDNIGHT + 19 * HOUR);
        assertEquals("or at midnight, whatever comes first", MIDNIGHT + DAY, today.lookAt(MIDNIGHT + 20 * HOUR));
    }

    @Test
    public void theStreakIsOverAfterAWholeDayMissedUnlessASparkCoversIt() throws JSONException {
        Today today = done();
        assertEquals("the day after", Today.Fire.YET, today.fire(NOON + DAY));
        assertEquals("a day missed", Today.Fire.OVER, today.fire(NOON + 2 * DAY));
        Today sparks = new Today();
        sparks.told(said(day("2026-12-25", true, 10, 2), list(1)), NOON);
        assertEquals(Today.Fire.YET, sparks.fire(NOON + 3 * DAY));
        assertEquals(Today.Fire.OVER, sparks.fire(NOON + 4 * DAY));
        Today open = notYet();   // not done on the day the bot spoke of
        assertEquals(Today.Fire.OVER, open.fire(NOON + DAY));
        Today never = new Today();
        never.told(said(day("2026-12-25", false, 0, 0), new JSONArray()), NOON);
        assertEquals("the bot says it is over, or it never began", Today.Fire.OVER, never.fire(NOON));
    }

    @Test
    public void acrossTheNewYearAndAShortMonth() throws JSONException {
        Today today = new Today();
        long lastDay = MIDNIGHT + 6 * DAY;   // 31 December
        assertEquals("2026-12-31", Today.date(lastDay));
        today.told(said(day("2026-12-31", true, 16, 0), new JSONArray()), lastDay + HOUR);
        assertEquals("2027-01-01", Today.date(lastDay + DAY));
        assertEquals(Today.Fire.YET, today.fire(lastDay + DAY));
        assertEquals(Today.Fire.OVER, today.fire(lastDay + 2 * DAY));
    }

    // ---- the reminder

    @Test
    public void itComesAtItsTimeOnceADay() throws JSONException {
        Today today = again(notYet());
        assertEquals(EVENING, today.remindAt(NOON));
        assertNull("not a second too early", today.due(EVENING - 1, true));
        assertEquals("day 0", today.due(EVENING, false).text);
        assertEquals("wk", today.due(EVENING, false).open);
        today.shown(EVENING);
        today = again(today);
        assertNull("one a day", today.due(EVENING + HOUR, true));
        assertEquals("then tomorrow's", EVENING + DAY, today.remindAt(EVENING));
        assertEquals("day 1", today.due(EVENING + DAY, false).text);
    }

    @Test
    public void aPhoneThatWasOffShowsItLaterThatDayButNeverAfterMidnight() throws JSONException {
        Today today = notYet();
        assertEquals("day 0", today.due(MIDNIGHT + DAY - 1, false).text);
        assertNull(today.due(MIDNIGHT + DAY, false));
        assertEquals("tomorrow is tomorrow's own", EVENING + DAY, today.remindAt(MIDNIGHT + DAY));
    }

    @Test
    public void noneAfterAnExerciseOnThisPhoneWhateverTheBotAnswers() throws JSONException {
        Today today = again(done());
        assertNull(today.due(EVENING, true));
        assertEquals(EVENING + DAY, today.remindAt(NOON));
        assertFalse("nothing to ask", today.asks(EVENING, false));
        // the result still waits on the phone, so the bot doesn't know
        assertTrue(today.answered(said(day("2026-12-25", false, 9, 0), list(0)), today.turn, 0, EVENING));
        assertNull(today.due(EVENING, true));
        assertEquals(Today.Fire.DONE, today.fire(EVENING));
        assertEquals(10, today.streak());
        assertEquals("and tomorrow's list is the one from after the exercise", "day 1", today.due(EVENING + DAY, false).text);
    }

    @Test
    public void noneAfterAnExerciseInTelegram() throws JSONException {
        Today today = notYet();
        assertTrue(today.asks(EVENING, false));
        assertTrue(today.answered(said(day("2026-12-25", true, 10, 0), list(1)), today.turn, EVENING, EVENING));
        assertNull(today.due(EVENING, true));
        assertEquals(Today.Fire.DONE, today.fire(EVENING));
    }

    @Test
    public void whatNeedsTheBotsYesStaysSilentWithoutIt() throws JSONException {
        Today today = notYet();
        long later = EVENING + 3 * DAY;
        assertEquals("the phone wakes up for it all the same", later, today.remindAt(EVENING + 2 * DAY));
        assertTrue(today.asks(later, false));
        assertNull(today.due(later, false));
        assertEquals("day 3", today.due(later, true).text);
    }

    @Test
    public void withTheAppOpenATimeThatHasPassedIsOver() throws JSONException {
        Today today = notYet();
        today.told(said(day("2026-12-25", false, 9, 0), list(0)), EVENING + HOUR);
        assertNull(today.due(EVENING + 2 * HOUR, true));
        assertEquals(EVENING + DAY, today.remindAt(EVENING + HOUR));
        Today early = notYet();   // a start before the time takes nothing away
        early.told(said(day("2026-12-25", false, 9, 0), list(0)), EVENING - HOUR);
        assertNotNull(early.due(EVENING, false));
    }

    @Test
    public void switchedOffAnEmptyListAndTheWidgetLivesOn() throws JSONException {
        Today today = new Today();
        today.told(said(day("2026-12-25", false, 9, 0), new JSONArray()), NOON);
        assertEquals(0, today.remindAt(NOON));
        assertNull(today.due(EVENING, true));
        assertFalse(today.asks(EVENING, false));
        assertEquals(Today.Fire.YET, today.fire(EVENING));
        JSONObject none = said(day("2026-12-25", false, 9, 0), null);
        none.remove("plan");
        today.told(none, NOON);
        assertEquals("no list at all", 0, today.remindAt(NOON));
    }

    @Test
    public void aListWithHoles() throws JSONException {
        JSONArray plan = new JSONArray().put(new JSONObject().put("at", EVENING + 5 * DAY).put("text", "five").put("open", ""))
            .put(JSONObject.NULL).put("nonsense").put(new JSONObject()).put(new JSONObject().put("at", EVENING + DAY))   // no sentence
            .put(new JSONObject().put("text", "no time")).put(new JSONObject().put("at", "soon").put("text", "no time either"))
            .put(new JSONObject().put("at", EVENING + 2 * DAY).put("text", "two").put("open", JSONObject.NULL));
        Today today = new Today();
        today.told(said(day("2026-12-25", false, 9, 0), plan), NOON);
        today = again(today);
        assertEquals("the days in between have none", EVENING + 2 * DAY, today.remindAt(NOON));
        assertNull(today.due(EVENING, true));
        assertNull(today.due(EVENING + DAY, true));
        assertEquals("two", today.due(EVENING + 2 * DAY, false).text);
        assertEquals("", today.due(EVENING + 2 * DAY, false).open);
        assertEquals(EVENING + 5 * DAY, today.remindAt(EVENING + 2 * DAY));
        assertEquals(0, today.remindAt(EVENING + 5 * DAY));
    }

    // ---- the question to the bot

    @Test
    public void whereAndWhatItAsks() throws JSONException {
        Today today = notYet();
        assertEquals("https://bot.example/app/today", today.address());
        assertEquals("{\"ticket\":\"ticket-1\"}", today.question(true));
        assertFalse(new JSONObject(today.question(false)).getBoolean("can"));
        assertEquals("ticket-1", new JSONObject(today.question(false)).getString("ticket"));
        Today open = new Today();
        open.told(said(day("2026-12-25", false, 9, 0), list(0)).put("api", "http://bot.example/app/"), NOON);
        assertNull("the ticket never goes out without https", open.address());
        assertEquals("the widget lives all the same", Today.Fire.YET, open.fire(NOON));
    }

    @Test
    public void theWidgetAsksEverySixHoursAtMostAndAfterAnHourWhenNobodyAnswered() throws JSONException {
        Today today = done();
        assertFalse(today.asks(NOON + 6 * HOUR - 1, true));
        assertTrue(today.asks(NOON + 6 * HOUR, true));
        assertFalse("without a widget there is nothing to ask for", today.asks(NOON + 6 * HOUR, false));
        today.unanswered(NOON + 6 * HOUR);
        assertFalse(today.asks(NOON + 7 * HOUR - 1, true));
        assertTrue(today.asks(NOON + 7 * HOUR, true));
        assertEquals(NOON + 7 * HOUR, today.lookAt(NOON + 6 * HOUR));
        assertTrue(today.answered(said(day("2026-12-25", true, 10, 0), list(1)), today.turn, 0, NOON + 7 * HOUR));
        assertFalse(today.asks(NOON + 8 * HOUR, true));
    }

    @Test
    public void anAnswerFromBeforeTheExerciseIsTooOld() throws JSONException {
        Today today = notYet();
        int asked = today.turn;
        today.told(said(day("2026-12-25", true, 10, 0), list(1)), EVENING);
        assertFalse(today.answered(said(day("2026-12-25", false, 9, 0), list(0)), asked, 0, EVENING + 3));
        assertEquals(Today.Fire.DONE, today.fire(EVENING + 3));
        Today out = notYet();
        asked = out.turn;
        out = out.cleared();
        assertFalse("logged out while the question was on its way", out.answered(said(day("2026-12-25", false, 9, 0), list(0)), asked, 0, EVENING + 3));
        assertTrue(out.out());
    }

    @Test
    public void anAnswerWithoutADayChangesNothing() throws JSONException {
        Today today = notYet();
        for (JSONObject answer : new JSONObject[] {new JSONObject(), new JSONObject().put("day", JSONObject.NULL), new JSONObject().put("day", new JSONObject().put("date", "tomorrow"))}) {
            assertFalse(today.answered(answer, today.turn, 0, NOON));
            today.told(answer, NOON);
            assertEquals(Today.Fire.YET, today.fire(NOON));
        }
        assertEquals(EVENING, today.remindAt(NOON));
    }

    @Test
    public void anotherPersonOnThisPhoneStartsAfresh() throws JSONException {
        Today today = done();
        today.told(said(day("2026-12-25", false, 3, 0), list(0)).put("ticket", "ticket-2"), NOON + HOUR);
        assertEquals("the first one's exercise isn't the second one's", Today.Fire.YET, today.fire(NOON + HOUR));
        assertEquals("day 0", today.due(EVENING, false).text);
    }

    // ---- a wrong clock

    @Test
    public void aClockADayAheadBringsNoWrongReminder() throws JSONException {
        long ahead = 26 * HOUR;   // the phone thinks it is tomorrow, 14:00
        Today today = new Today();
        today.told(said(day("2026-12-25", true, 10, 0), list(1)), NOON + ahead);
        assertTrue("the app's answer is for another day than the phone's", today.doubtful(NOON + ahead));
        assertTrue(today.answered(said(day("2026-12-25", true, 10, 0), list(1)), today.turn, NOON, NOON + ahead));
        today = again(today);
        assertFalse(today.doubtful(NOON + ahead));
        assertEquals("the bot's clock counts", Today.Fire.DONE, today.fire(NOON + ahead));
        assertNull(today.due(EVENING + ahead, true));
        assertEquals("tomorrow's comes tomorrow, not today", EVENING + DAY + ahead, today.remindAt(NOON + ahead));
        assertEquals("day 1", today.due(EVENING + DAY + ahead, false).text);
        assertTrue(today.answered(said(day("2026-12-25", true, 10, 0), list(1)), today.turn, MIDNIGHT + 19 * HOUR, MIDNIGHT + 19 * HOUR + ahead));
        assertEquals("the widget's midnight is the bot's", MIDNIGHT + DAY + ahead, today.lookAt(MIDNIGHT + 23 * HOUR + ahead));
    }

    @Test
    public void anExerciseWithoutInternetOnAPhoneWithAWrongClock() throws JSONException {
        long behind = -30 * HOUR;
        Today today = new Today();
        today.told(said(day("2026-12-25", false, 9, 0), list(0)), NOON + behind);
        assertTrue(today.answered(said(day("2026-12-25", false, 9, 0), list(0)), today.turn, NOON, NOON + behind));
        // without internet the page knows the day only by the phone's clock
        today.told(said(day(Today.date(NOON + behind), true, 10, 0), list(1)), NOON + behind);
        assertEquals(Today.Fire.DONE, today.fire(NOON + behind));
        assertNull(today.due(EVENING + behind, true));
        // ... also when the phone didn't know yet that its clock is wrong
        Today fresh = new Today();
        fresh.told(said(day(Today.date(NOON + behind), true, 10, 0), list(1)), NOON + behind);
        assertTrue(fresh.answered(said(day("2026-12-25", false, 9, 0), list(0)), fresh.turn, NOON, NOON + behind));
        assertEquals(Today.Fire.DONE, fresh.fire(NOON + behind));
        assertNull(fresh.due(EVENING + behind, true));
    }

    @Test
    public void aClockThatIsAFewMinutesWrongOrWasPutRight() throws JSONException {
        Today today = notYet();
        assertTrue(today.answered(said(day("2026-12-25", false, 9, 0), list(0)), today.turn, NOON, NOON + 3 * MINUTE));
        assertEquals("a few minutes don't matter", EVENING, today.remindAt(NOON + 3 * MINUTE));
        assertTrue(today.answered(said(day("2026-12-25", false, 9, 0), list(0)), today.turn, NOON, NOON + 2 * HOUR));
        assertEquals(EVENING + 2 * HOUR, today.remindAt(NOON + 2 * HOUR));
        today.clockSet();   // somebody has put the clock right
        assertEquals(EVENING, today.remindAt(NOON));
        assertTrue("and the bot is asked soon", today.asks(NOON, true));
    }

    @Test
    public void aClockSetBackDoesntKeepTheWidgetFromAsking() throws JSONException {
        Today today = notYet();
        assertTrue(today.asks(NOON - 3 * DAY, true));
        assertTrue(today.lookAt(NOON - 3 * DAY) <= NOON - 2 * DAY);
    }

    @Test
    public void theNotificationIsOverWithTheDay() throws JSONException {
        assertEquals(MIDNIGHT + DAY, notYet().endOfDay(EVENING));
    }
}
