import XCTest

/// The real thing for 1.0: the page goes onto the Home Screen from Safari and is opened from its icon.
final class HomeScreen: Look {

    /// Apple's own words, in the languages the run uses, or the hidden names of its buttons.
    private let done = ["Done", "Fertig", "Готово"]

    /// The app behind the icon: iOS runs Home Screen web apps in a program of their own. Should another iOS do it differently,
    /// `openFromIcon` finds the one that is in front.
    private var icon = XCUIApplication(bundleIdentifier: "com.apple.webapp")
    private let programs = ["com.apple.webapp", "com.apple.SafariViewService", "com.apple.mobilesafari"]

    private var iconOnHomeScreen: XCUIElement {
        springboard.icons.matching(NSPredicate(format: "label CONTAINS 'DEUS'")).firstMatch
    }

    private func home() { XCUIDevice.shared.press(.home); pause(1.5) }

    private func openFromIcon(_ name: String) {
        for attempt in 1...2 {
            home()
            for _ in 0..<3 where !(iconOnHomeScreen.exists && iconOnHomeScreen.isHittable) { springboard.swipeLeft(); pause(0.8) }
            guard iconOnHomeScreen.exists else { lost("icon", in: springboard); return XCTFail("no DEUS icon on the Home Screen") }
            press(iconOnHomeScreen)
            shot("\(name)-opening", after: 0.3)
            let end = Date().addingTimeInterval(25)
            repeat {
                for program in programs where XCUIApplication(bundleIdentifier: program).state == .runningForeground {
                    if icon.state != .runningForeground { icon = XCUIApplication(bundleIdentifier: program); note("the app behind the icon runs as \(program)") }
                    return
                }
                pause(0.5)
            } while Date() < end
            // seen on iOS 26.2: the app is there, but Apple's test tool doesn't notice (the picture shows which of the two it was)
            lost("webapp-\(attempt)", in: springboard)
            note("nothing in front after a tap on the icon, says the test tool: \(programs.map { "\($0) \(XCUIApplication(bundleIdentifier: $0).state.rawValue)" })")
        }
        XCTFail("no program known to us is in front after two taps on the icon")
    }

    func test1_FromSafariToTheIconAndBackAgain() {
        // 1. Safari: the way onto the Home Screen (or the login, in an app without it)
        safari.launch()
        open(Given.app)
        let start = arrive(in: safari)
        pause(4)
        closeSafarisTip()
        note("first screen in Safari: \(start)")
        shot("home-01-safari", after: 1)
        tree("home-01-safari", of: safari)
        dark(); shot("home-01-safari-dark", after: 1.5); light(); pause(0.5)

        // 2. Share: behind «···» since iOS 26, in the bar at the bottom before
        guard openShareSheet("home") else { return }

        // 3. «Add to Home Screen»
        guard let entry = addEntry("home") else { lost("add-to-home-screen", in: safari); return XCTFail("no «Add to Home Screen»") }
        note("Safari's own name for it: «\(entry.label)»")
        shot("home-05-entry", after: 0.3)
        press(entry)
        // iOS 26 shows an empty dialog first and asks our page for the name and the icon then. Nobody taps «Add» on an empty dialog
        let opened = Date(), name = safari.tables.textFields.firstMatch
        shot("home-06-dialog", after: 1)
        let filled = name.waitForExistence(timeout: 60)
        note("the dialog \(filled ? "is filled in" : "is still empty") after \(Int(Date().timeIntervalSince(opened))) s, name: «\(filled ? name.value as? String ?? "" : "")»")
        shot("home-06-dialog-full", after: 1)
        // The icon comes last, first there is a letter in its place. Whoever taps «Add» on the letter keeps it on the Home Screen
        // (seen on iOS 26.2). Does our icon show up in the dialog, so that somebody can wait for it?
        var ours = false
        for _ in 0..<20 where !ours { ours = iconInDialog; if !ours { pause(1.5) } }
        note("our icon \(ours ? "is in the dialog" : "never showed up in the dialog") after \(Int(Date().timeIntervalSince(opened))) s")
        shot("home-06-dialog-icon", after: 0.5)
        tree("home-06-dialog", of: safari)
        guard confirmAdding() else { return }
        shot("home-07-added", after: 2.5)
        safari.activate()
        shot("home-08-back-in-safari", after: 2)

        // 4. the icon
        home()
        guard iconOnHomeScreen.waitForExistence(timeout: 10) else { lost("icon", in: springboard); return XCTFail("no DEUS icon on the Home Screen") }
        note("icon on the Home Screen: «\(iconOnHomeScreen.label)»")
        for _ in 0..<3 where !iconOnHomeScreen.isHittable { springboard.swipeLeft(); pause(0.8) }
        shot("home-09-icon")
        note("the icon on the Home Screen is our own: \(iconIsOurs)")
        mock("watch=on")   // from here on the page tells what happens to it
        openFromIcon("home-10")
        see("login_btn", in: icon, 40)
        shot("home-11-login", after: 1.5)
        tree("home-11-login", of: icon)

        // 5. the way to Telegram and back: the code screen has to be there again
        press("login_btn", in: icon)
        shot("home-12-to-telegram", after: 4)
        note("after «log in with Telegram»: icon app \(icon.state.rawValue), Safari \(safari.state.rawValue) (4 = in front)")
        answerAlert("home-12-no-telegram", in: icon)
        if icon.state != .runningForeground { openFromIcon("home-13") } else if any(done, in: icon, .button).exists { press(any(done, in: icon, .button)); pause(1) }
        see("login_code_h", in: icon, 30)
        shot("home-14-code", after: 2)
        tree("home-14-code", of: icon)

        answerAlert("home-14-still-there", in: icon, 1)

        // 6. the code: pasted, where the app offers it, else typed
        hand("paste?123456")
        let pasting = Date()
        if Given.texts["ip_paste"] != nil, thing(text("ip_paste"), in: icon, .button).waitForExistence(timeout: 3) {
            note("home-15-paste: \(paste(on: thing(text("ip_paste"), in: icon, .button).frame, "home-15-paste"))")
        }
        if first(of: ["tab_progress", "retry"], in: icon, 14) == nil {   // («retry»: pasted, but the line was bad)
            // whatever happened there: a student closes the app, opens it again and types
            shot("home-15-paste-nothing", after: 0)
            note("the code was typed, after the app was closed and opened again")
            home(); icon.terminate(); pause(1)
            openFromIcon("home-16")
            see("login_code_h", in: icon, 30)
            let field = icon.textFields.firstMatch
            press(field)
            shot("home-16-keyboard", after: 1.5)
            field.typeText("123456")
        } else { note("the code was pasted") }
        for line in heard(since: pasting) where line.text.contains("clipboard") || line.text.contains("stood still") || line.text.contains("log-in says") { note("home-15-paste, the page: \(line.text)") }
        getIn(icon)
        shot("home-17-home", after: 2)
        tree("home-17-home", of: icon)

        // 7. closed for good and opened again: still logged in?
        home()
        icon.terminate()
        pause(1)
        openFromIcon("home-18")
        see("tab_progress", in: icon, 40)
        XCTAssertFalse(thing(text("login_btn"), in: icon).exists, "logged out after closing the app")
        shot("home-19-again", after: 2)
        note("Home Screen app closed and opened again: still logged in")
        dark(); shot("home-20-dark", after: 2)
        home(); icon.terminate(); pause(1)
        openFromIcon("home-21")
        shot("home-22-dark-again", after: 3)
        light()

        // 8. a student who has set the phone's text to large
        hand("text?extra-extra-extra-large")
        home(); openFromIcon("home-23")
        shot("home-24-large-text", after: 3)
        hand("text?large")

        // 9. the picture of the icon, last: a wrong one is no reason to leave out the rest
        home(); icon.terminate(); pause(1)
        for _ in 0..<3 where !iconOnHomeScreen.isHittable { springboard.swipeLeft(); pause(0.8) }
        shot("home-25-icon-later")
        XCTAssertTrue(iconIsOurs, "the icon on the Home Screen is not ours, but iOS's own letter")
    }

    /// Ours has a red bar. iOS's makeshift is a white letter on grey or black.
    private var iconIsOurs: Bool { iconOnHomeScreen.exists && red(in: iconOnHomeScreen.frame) > 0.01 }

    /// The first seconds after a tap on the icon: what iOS shows itself, our launch picture, the app's own start screen. By day,
    /// then twice on a dark phone: does iOS take the dark launch picture at once, from the second time on, or never? The page and
    /// the bot's answer come late, as on a slow line, so that each of them can be seen.
    func test3_LaunchPictures() {
        mock("hold=3&answer=slow&for=start&seconds=3&watch=on")
        for (name, night) in [("start-1-day", false), ("start-2-night", true), ("start-3-night-again", true), ("start-4-day-again", false)] {
            if night { dark() } else { light() }
            icon.terminate()
            home()
            guard iconOnHomeScreen.waitForExistence(timeout: 10) else { lost("icon", in: springboard); return XCTFail("no DEUS icon on the Home Screen") }
            for _ in 0..<3 where !iconOnHomeScreen.isHittable { springboard.swipeLeft(); pause(0.8) }
            hand("burst?\(name)"); pause(3)   // the Mac's first picture takes a while
            press(iconOnHomeScreen)
            see("tab_progress", in: icon, 40)
            pause(4)
        }
        light()
        mock("hold=0&answer=ok&for=api&watch=off")
    }

    /// What the app behind the icon can do, and what app/platform.js thinks it is running in (tools/mock/phone.html).
    func test2_WhatTheIconAppCanDo() {
        // The offline part opens the app from the phone's own storage, so the phone would never ask for this page. Its off switch first:
        // the app is opened once, sees the switch and sends its worker away.
        mock("offline=off")
        defer { mock("page=app&offline=on"); icon.terminate() }
        icon.terminate()
        openFromIcon("home-29")
        if first(of: ["tab_progress", "login_btn"], in: icon, 40) == nil { lost("icon-before-phone-page", in: icon) }
        pause(8)
        mock("page=phone")
        icon.terminate()
        openFromIcon("home-30")
        let button = { (name: String) in self.icon.webViews.buttons[name].firstMatch }
        guard button("Haptics").waitForExistence(timeout: 40) else { lost("icon-phone-page", in: icon); return XCTFail("the page for the phone's functions did not open") }
        shot("home-31-functions", after: 1.5)
        for line in icon.webViews.staticTexts.allElementsBoundByIndex.map(\.label) where line.contains(" = ") { note("Home Screen app: \(line)") }
        press(button("Service worker")); pause(3)
        press(button("Question")); answerAlert("home-32-question", in: icon)
        press(button("Microphone")); answerAlert("home-33-microphone", in: icon, 5); pause(2)
        press(button("Save picture"))
        shot("home-34-save-picture", after: 3)
        tree("home-34-save-picture", of: icon)
        icon.swipeDown(velocity: .fast); pause(1)
        shot("home-35-answers", after: 1)
        for line in icon.webViews.staticTexts.allElementsBoundByIndex.map(\.label) where line.contains(": ") { note("Home Screen app answers: \(line)") }
    }
}
