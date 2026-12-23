import XCTest

/// The real thing for 1.0: the page goes onto the Home Screen from Safari and is opened from its icon.
final class HomeScreen: Look {

    /// Apple's own words, in the languages the run uses.
    private let share = ["Share", "Teilen", "Поделиться", "ShareButton"]
    private let more = ["More", "Mehr", "Ещё", "Еще", "MoreMenuButton"]
    private let add = ["Add to Home Screen", "Zum Home-Bildschirm", "На экран «Домой»", "На экран «Домой»"]
    private let confirm = ["Add", "Hinzufügen", "Добавить"]
    private let done = ["Done", "Fertig", "Готово", "Close", "Schließen", "Закрыть"]

    /// The app behind the icon: iOS runs Home Screen web apps in a program of their own.
    private let icon = XCUIApplication(bundleIdentifier: "com.apple.webapp")

    private var iconOnHomeScreen: XCUIElement {
        springboard.icons.matching(NSPredicate(format: "label CONTAINS 'DEUS'")).firstMatch
    }

    private func home() { XCUIDevice.shared.press(.home); pause(1.2) }

    private func openFromIcon(_ name: String) {
        home()
        guard iconOnHomeScreen.waitForExistence(timeout: 10) else { lost("icon", in: springboard); return XCTFail("no DEUS icon on the Home Screen") }
        press(iconOnHomeScreen)
        shot("\(name)-opening", after: 0.3)
        XCTAssertTrue(icon.wait(for: .runningForeground, timeout: 20), "the app behind the icon does not run")
    }

    func test1_FromSafariToTheIconAndBackAgain() {
        // 1. Safari
        safari.launch()
        open(Given.app)
        guard safari.webViews.firstMatch.waitForExistence(timeout: 60) else { lost("page", in: safari); return XCTFail("the page did not open") }
        shot("home-01-safari", after: 6)
        tree("home-01-safari", of: safari)
        closeSafarisTip()

        // 2. Share: behind «···» since iOS 26, in the bar at the bottom before
        var shareButton = any(share, in: safari, .button)
        if !shareButton.waitForExistence(timeout: 2) {
            let moreButton = any(more, in: safari, .button)
            guard moreButton.waitForExistence(timeout: 5) else { lost("more", in: safari); return XCTFail("neither «Share» nor «···» in Safari") }
            press(moreButton)
            shot("home-02-more", after: 1.5)
            tree("home-02-more", of: safari)
            shareButton = any(share, in: safari)
        }
        guard shareButton.waitForExistence(timeout: 6) else { lost("share", in: safari); return XCTFail("no «Share»") }
        press(shareButton)
        shot("home-03-share", after: 2.5)
        tree("home-03-share", of: safari)

        // 3. «Add to Home Screen», further down in the sheet
        let entry = any(add, in: safari)
        for _ in 0..<5 where !(entry.exists && entry.isHittable) { safari.swipeUp(); pause(0.8) }
        guard entry.exists else { lost("add-to-home-screen", in: safari); return XCTFail("no «Add to Home Screen»") }
        shot("home-04-entry")
        press(entry)
        shot("home-05-dialog", after: 2.5)
        tree("home-05-dialog", of: safari)
        let ok = any(confirm, in: safari, .button)
        guard ok.waitForExistence(timeout: 6) else { lost("add", in: safari); return XCTFail("no «Add»") }
        press(ok)
        pause(2)

        // 4. the icon
        home()
        guard iconOnHomeScreen.waitForExistence(timeout: 10) else { lost("icon", in: springboard); return XCTFail("no DEUS icon on the Home Screen") }
        note("icon on the Home Screen: \(iconOnHomeScreen.label)")
        shot("home-06-icon")
        openFromIcon("home-07")
        see("login_btn", in: icon, 40)
        shot("home-08-login", after: 1.5)
        tree("home-08-login", of: icon)

        // 5. the way to Telegram and back: the code screen has to be there again
        press("login_btn", in: icon)
        shot("home-09-to-telegram", after: 5)
        tree("home-09-to-telegram", of: icon)
        note("after «log in with Telegram»: icon app \(icon.state.rawValue), Safari \(safari.state.rawValue) (4 = in front)")
        let back = any(done, in: icon, .button)
        if back.exists { press(back); pause(1) } else { openFromIcon("home-10") }
        see("login_code_h", in: icon, 30)
        shot("home-11-code", after: 2)
        let field = icon.textFields.firstMatch
        press(field)
        shot("home-12-keyboard", after: 1.5)
        field.typeText("123456")
        see("tab_progress", in: icon, 30)
        shot("home-13-home", after: 2)
        tree("home-13-home", of: icon)

        // 6. closed for good and opened again: still logged in?
        home()
        icon.terminate()
        pause(1)
        openFromIcon("home-14")
        see("tab_progress", in: icon, 30)
        XCTAssertFalse(thing(text("login_btn"), in: icon).exists, "logged out after closing the app")
        shot("home-15-again", after: 2)
        note("closed and opened again: still logged in")
        dark()
        shot("home-16-dark", after: 1.5)
        light()
    }
}
