import XCTest

/// The real thing for 1.0: the page goes onto the Home Screen from Safari and is opened from its icon.
final class HomeScreen: Look {

    /// Apple's own words, in the languages the run uses, or the hidden names of its buttons.
    private let share = ["Share", "Teilen", "Поделиться", "ShareButton"]
    private let more = ["MoreMenuButton", "More", "Mehr", "Ещё", "Еще"]
    private let confirm = ["Add", "Hinzufügen", "Добавить"]
    private let done = ["Done", "Fertig", "Готово"]
    private let paste = ["Paste", "Einsetzen", "Einfügen", "Вставить", "Allow Paste", "Einsetzen erlauben", "Разрешить вставку"]

    /// The app behind the icon: iOS runs Home Screen web apps in a program of their own.
    private let icon = XCUIApplication(bundleIdentifier: "com.apple.webapp")

    private var iconOnHomeScreen: XCUIElement {
        springboard.icons.matching(NSPredicate(format: "label CONTAINS 'DEUS'")).firstMatch
    }

    private func home() { XCUIDevice.shared.press(.home); pause(1.5) }

    private func openFromIcon(_ name: String) {
        home()
        for _ in 0..<3 where !(iconOnHomeScreen.exists && iconOnHomeScreen.isHittable) { springboard.swipeLeft(); pause(0.8) }
        guard iconOnHomeScreen.exists else { lost("icon", in: springboard); return XCTFail("no DEUS icon on the Home Screen") }
        press(iconOnHomeScreen)
        shot("\(name)-opening", after: 0.3)
        if !icon.wait(for: .runningForeground, timeout: 25) { lost("webapp", in: springboard); XCTFail("the app behind the icon does not run") }
    }

    /// «Add to Home Screen» in the share sheet. It can be hidden behind a round «More» button or further down.
    private func addEntry() -> XCUIElement? {
        let named = NSPredicate(format: "label CONTAINS 'Home Screen' OR label CONTAINS 'Home-Bildschirm' OR label CONTAINS '«Домой»'")
        let hidden = NSPredicate(format: "(label CONTAINS 'More' OR label CONTAINS 'Mehr' OR label CONTAINS 'Weitere' OR label CONTAINS 'Ещё' OR label CONTAINS 'Еще' OR label CONTAINS[c] 'больше') AND identifier != 'MoreMenuButton'")
        for round in 0..<8 {
            for kind in [XCUIElement.ElementType.cell, .button] {
                let entry = safari.descendants(matching: kind).matching(named).firstMatch
                if entry.exists && entry.isHittable { return entry }
            }
            if round == 1 || round == 4 {
                for kind in [XCUIElement.ElementType.button, .cell] {
                    let button = safari.descendants(matching: kind).matching(hidden).firstMatch
                    guard button.exists && button.isHittable else { continue }
                    note("«Add to Home Screen» is behind «\(button.label)» in the share sheet")
                    press(button)
                    shot("home-04-share-more", after: 1.5)
                    tree("home-04-share-more", of: safari)
                    break
                }
            } else if round > 1 { safari.swipeUp() }
            pause(1)
        }
        return nil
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
        var shareButton = any(share, in: safari, .button)
        if !(shareButton.exists && shareButton.isHittable) {
            let moreButton = any(more, in: safari, .button)
            guard moreButton.waitForExistence(timeout: 5) else { lost("more", in: safari); return XCTFail("neither «Share» nor «···» in Safari") }
            press(moreButton)
            shot("home-02-more", after: 1.5)
            tree("home-02-more", of: safari)
            shareButton = any(share, in: safari, .button)
        }
        guard shareButton.waitForExistence(timeout: 6) else { lost("share", in: safari); return XCTFail("no «Share»") }
        note("Safari's own name for it: «\(shareButton.label)»")
        press(shareButton)
        shot("home-03-share", after: 3)
        tree("home-03-share", of: safari)

        // 3. «Add to Home Screen»
        guard let entry = addEntry() else { lost("add-to-home-screen", in: safari); return XCTFail("no «Add to Home Screen»") }
        note("Safari's own name for it: «\(entry.label)»")
        shot("home-05-entry", after: 0.3)
        press(entry)
        shot("home-06-dialog", after: 3)
        tree("home-06-dialog", of: safari)
        let ok = any(confirm, in: safari, .button)
        guard ok.waitForExistence(timeout: 6) else { lost("add", in: safari); return XCTFail("no «Add»") }
        press(ok)
        shot("home-07-added", after: 2.5)
        safari.activate()
        shot("home-08-back-in-safari", after: 2)

        // 4. the icon
        home()
        guard iconOnHomeScreen.waitForExistence(timeout: 10) else { lost("icon", in: springboard); return XCTFail("no DEUS icon on the Home Screen") }
        note("icon on the Home Screen: «\(iconOnHomeScreen.label)»")
        for _ in 0..<3 where !iconOnHomeScreen.isHittable { springboard.swipeLeft(); pause(0.8) }
        shot("home-09-icon")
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

        // 6. the code: pasted, where the app offers it, else typed
        hand("paste?123456")
        if Given.texts["ip_paste"] != nil, thing(text("ip_paste"), in: icon, .button).waitForExistence(timeout: 3) {
            press(thing(text("ip_paste"), in: icon, .button))
            shot("home-15-paste", after: 1.2)
            tree("home-15-paste", of: icon)
            let bubble = any(paste, in: icon)
            if bubble.waitForExistence(timeout: 2) { note("iOS asks before pasting: «\(bubble.label)»"); press(bubble) }
        }
        if first(of: ["tab_progress"], in: icon, 8) == nil {
            note("the code was typed")
            let field = icon.textFields.firstMatch
            press(field)
            shot("home-16-keyboard", after: 1.5)
            field.typeText("123456")
        } else { note("the code was pasted") }
        see("tab_progress", in: icon, 30)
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
    }

    /// What the app behind the icon can do, and what app/platform.js thinks it is running in (tools/mock/phone.html).
    func test2_WhatTheIconAppCanDo() {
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
        mock("page=app")
        icon.terminate()
    }
}
