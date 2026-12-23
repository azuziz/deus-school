package com.deusschool.lernen;

import android.app.Activity;
import android.view.WindowManager;
import android.webkit.JsResult;
import android.webkit.WebView;
import androidx.appcompat.app.AlertDialog;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebChromeClient;

/** The page's own questions («Finish and send the talk?») with the phone's words on the buttons: Capacitor's say
 *  «OK» and «Cancel» in English on every phone. */
class DeusChrome extends BridgeWebChromeClient {

    private final Activity activity;

    DeusChrome(Bridge bridge) {
        super(bridge);
        activity = bridge.getActivity();
    }

    @Override
    public boolean onJsAlert(WebView view, String url, String message, JsResult result) {
        return ask(message, result, false);
    }

    @Override
    public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
        return ask(message, result, true);
    }

    private boolean ask(String message, JsResult result, boolean canSayNo) {
        if (activity.isFinishing()) {
            result.cancel();
            return true;
        }
        AlertDialog.Builder builder = new AlertDialog.Builder(activity)
            .setMessage(message)
            .setPositiveButton(android.R.string.ok, (dialog, which) -> result.confirm())
            .setOnCancelListener((dialog) -> result.cancel());
        if (canSayNo) builder.setNegativeButton(android.R.string.cancel, (dialog, which) -> result.cancel());
        AlertDialog dialog = builder.create();
        // a question on top of a task without screenshots is protected too
        int secure = WindowManager.LayoutParams.FLAG_SECURE;
        if ((activity.getWindow().getAttributes().flags & secure) != 0 && dialog.getWindow() != null) dialog.getWindow().addFlags(secure);
        dialog.show();
        return true;
    }
}
