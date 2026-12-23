package com.deusschool.lernen;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/** The icon's shortcuts (res/xml/shortcuts.xml) land here for a moment. Android empties the task a shortcut starts in,
 *  and with it an exercise somebody is in the middle of; this activity has a task of its own and passes the wish on to
 *  the app as it is. */
public class ShortcutActivity extends Activity {

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        String open = MainActivity.section(getIntent());
        startActivity(new Intent(this, MainActivity.class).putExtra("open", open).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        finish();
    }
}
