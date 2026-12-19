package com.deusschool.lernen;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(DeusScreenPlugin.class);   // the app's own native part (no-screenshot tasks)
        super.onCreate(savedInstanceState);
    }
}
