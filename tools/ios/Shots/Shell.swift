import XCTest

/// The native iPhone app (apk/ios) with the stand-in for the bot behind it: the first start without internet, the login,
/// closed and opened again, and what its own plugin does. Skipped when run.sh had no app to install.
final class Shell: Look {

    private let app = XCUIApplication(bundleIdentifier: "com.deusschool.lernen")

    /// The page behind the app when there is no connection (apk/www/offline.html), in the languages the run uses.
    private let offline = ["No connection", "Keine Verbindung", "Нет подключения", "Internet yo'q"]
    private let again = ["Try again", "Noch einmal versuchen", "Попробовать ещё раз", "Qayta urinish"]

    override func setUpWithError() throws {
        try super.setUpWithError()
        try XCTSkipIf(Given.all["NATIVE"] != "yes", "the native app was not built")
    }

    /// iOS's own question («… would like to access the microphone»): a picture, then yes. The last button is the yes.
    private func allow(_ name: String) {
        let alert = springboard.alerts.firstMatch
        guard alert.waitForExistence(timeout: 8) else { return note("\(name): iOS asked nothing") }
        shot(name)
        note("\(name): \(alert.staticTexts.allElementsBoundByIndex.map(\.label).joined(separator: " | "))")
        press(alert.buttons.element(boundBy: alert.buttons.count - 1))
        pause(1)
    }

    func test1_OfflineLoginHome() {
        // 1. the very first start, without internet
        mock("answer=down&for=all")
        app.launch()
        shot("shell-01-launch", after: 0.2)
        let sorry = any(offline, in: app)
        if sorry.waitForExistence(timeout: 30) { shot("shell-02-offline", after: 1) } else { lost("shell-offline", in: app); note("the offline page did not come") }
        mock("answer=ok&for=api")
        let retry = any(again, in: app, .button)
        if retry.exists { press(retry) } else { app.terminate(); app.launch() }

        // 2. the login, light and dark
        see("login_btn", in: app, 40)
        shot("shell-03-login", after: 1.5)
        tree("shell-03-login", of: app)
        dark(); shot("shell-04-login-dark", after: 1.5); light(); pause(1)

        // 3. out to Telegram and back: the code screen has to wait here
        press("login_btn", in: app)
        shot("shell-05-to-telegram", after: 5)
        answerAlert("shell-05-no-telegram", in: app)
        XCTAssertNotEqual(app.state, .notRunning, "the app has died")
        note("after «log in with Telegram»: app \(app.state.rawValue), Safari \(safari.state.rawValue) (4 = in front, 3 = behind)")
        app.activate()
        see("login_code_h", in: app, 30)
        shot("shell-06-code", after: 1.5)
        let field = app.webViews.textFields.firstMatch
        press(field)
        shot("shell-07-keyboard", after: 1.5)
        field.typeText("123456")
        see("tab_progress", in: app, 30)
        shot("shell-08-home", after: 2)
        dark(); shot("shell-09-home-dark", after: 1.5)

        // 4. closed for good and opened again, in the dark: no light flash, still logged in
        app.terminate()
        app.launch()
        shot("shell-10-launch-dark", after: 0.2)
        see("tab_progress", in: app, 30)
        XCTAssertFalse(thing(text("login_btn"), in: app).exists, "logged out after closing the app")
        shot("shell-11-again-dark", after: 2)
        note("native app closed and opened again: still logged in")
        XCUIDevice.shared.press(.home)
        shot("shell-12-icon-dark", after: 2)
        light(); shot("shell-13-icon", after: 2)
    }

    func test2_WhatThePhoneCanDo() {
        mock("page=phone")
        app.resetAuthorizationStatus(for: .microphone)
        app.resetAuthorizationStatus(for: .photos)
        app.terminate()
        app.launch()
        let button = { (name: String) in self.app.webViews.buttons[name].firstMatch }
        guard button("Haptics").waitForExistence(timeout: 30) else { lost("shell-phone-page", in: app); return XCTFail("the page for the phone's functions did not open") }
        shot("shell-20-functions", after: 1.5)
        for line in app.webViews.staticTexts.allElementsBoundByIndex.map(\.label) where line.contains(" = ") { note("shell \(line)") }

        press(button("Haptics")); pause(1)
        press(button("Question"))
        let question = app.alerts.firstMatch
        if question.waitForExistence(timeout: 5) {
            shot("shell-21-question")
            note("question's buttons: \(question.buttons.allElementsBoundByIndex.map(\.label).joined(separator: ", "))")
            press(question.buttons.element(boundBy: question.buttons.count - 1)); pause(0.8)
        } else { lost("shell-question", in: app) }
        // the second copy of finished exercises: closed right after it was written, is it still there?
        press(button("Keep a copy")); pause(0.4)
        app.terminate(); app.launch()
        guard button("Keep a copy").waitForExistence(timeout: 30) else { lost("shell-again", in: app); return XCTFail("the page did not come back") }
        press(button("Keep a copy")); pause(1.5)
        let copy = app.webViews.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'keep: '")).firstMatch
        XCTAssertTrue(copy.exists && !copy.label.contains("«»"), "the copy did not survive closing the app: \(copy.exists ? copy.label : "no answer")")

        press(button("Service worker")); pause(3)
        press(button("Save picture"))
        allow("shell-22-photos"); pause(2)
        press(button("Microphone"))
        allow("shell-23-microphone"); pause(2)
        press(button("Protect"))
        shot("shell-24-protected", after: 1.5)
        press(button("Haptics")); pause(1)   // does the page still take taps while it is protected?
        press(button("Protect"))
        shot("shell-25-answers", after: 1.5)
        for line in app.webViews.staticTexts.allElementsBoundByIndex.map(\.label) where line.contains(": ") { note("shell answers \(line)") }

        press(button("Telegram link"))
        shot("shell-26-telegram-link", after: 5)
        note("a t.me link: app \(app.state.rawValue), Safari \(safari.state.rawValue) (4 = in front, 3 = behind)")
        app.activate()
        XCTAssertTrue(button("Haptics").waitForExistence(timeout: 15), "the page is gone after a link to Telegram")

        // another page of our own site: also outside, inside the app it would have no way back
        press(button("Web link"))
        XCTAssertTrue(safari.wait(for: .runningForeground, timeout: 15), "a page of the website did not open in Safari")
        app.activate()
        XCTAssertTrue(button("Haptics").waitForExistence(timeout: 15), "the page is gone after a link to the website")

        let settings = XCUIApplication(bundleIdentifier: "com.apple.Preferences")
        press(button("Phone settings"))
        XCTAssertTrue(settings.wait(for: .runningForeground, timeout: 15), "the phone's settings did not open")
        shot("shell-27-settings", after: 2)
        app.activate()
        mock("page=app")
    }

    /// While somebody records or mirrors the screen a protected test is covered. A simulator can't record itself: the
    /// app's debug build takes «-deus-recorded» as if it were recorded.
    func test3_CoverWhileRecorded() {
        mock("page=phone")
        app.terminate()
        app.launchArguments = ["-deus-recorded"]
        app.launch()
        let protect = app.webViews.buttons["Protect"].firstMatch
        guard protect.waitForExistence(timeout: 30) else { lost("shell-cover", in: app); return XCTFail("the page for the phone's functions did not open") }
        press(protect)
        shot("shell-30-recorded", after: 1.5)
        dark(); shot("shell-31-recorded-dark", after: 1.5); light()
        app.terminate()
        app.launchArguments = []
        mock("page=app")
    }
}
