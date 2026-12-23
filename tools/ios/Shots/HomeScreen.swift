import XCTest

/// The real thing for 1.0: the page put on the Home Screen from Safari, then opened from its icon.
final class HomeScreen: Look {

    /// Apple's own words, in the languages the run uses.
    private let share = ["Share", "Teilen", "Поделиться"]
    private let more = ["More", "Mehr", "Ещё", "Еще"]
    private let add = ["Add to Home Screen", "Zum Home-Bildschirm", "На экран «Домой»", "Добавить на экран «Домой»"]
    private let confirm = ["Add", "Hinzufügen", "Добавить"]

    private func any(_ words: [String], in app: XCUIApplication, _ type: XCUIElement.ElementType = .any) -> XCUIElement {
        app.descendants(matching: type).matching(NSPredicate(format: "label IN %@ OR identifier IN %@", words, words)).firstMatch
    }

    func test1_AddTheIconAndOpenIt() {
        safari.launch()
        open(Given.app)
        see("login_btn", in: safari, 60)
        print("TREE safari\n\(safari.debugDescription)")

        // iOS 26 and later: Share sits behind «···»; before, it is in the bar at the bottom
        let shareButton = any(share + ["ShareButton"], in: safari, .button)
        if !shareButton.waitForExistence(timeout: 3) {
            let moreButton = any(more + ["MoreMenuButton", "PageMenuButton"], in: safari, .button)
            guard moreButton.waitForExistence(timeout: 5) else { lost("share", in: safari); return XCTFail("neither Share nor More in Safari") }
            press(moreButton)
            shot("icon-01-more-menu", after: 1.5)
            print("TREE more\n\(safari.debugDescription)")
        }
        let shareNow = any(share + ["ShareButton"], in: safari)
        guard shareNow.waitForExistence(timeout: 5) else { lost("share", in: safari); return XCTFail("no Share") }
        press(shareNow)
        shot("icon-02-share-sheet", after: 2.5)
        print("TREE share\n\(safari.debugDescription)")

        let entry = any(add, in: safari)
        for _ in 0..<4 where !(entry.exists && entry.isHittable) { safari.swipeUp(); pause(0.8) }
        guard entry.exists else { lost("add-to-home-screen", in: safari); return XCTFail("no «Add to Home Screen»") }
        shot("icon-03-add-entry")
        press(entry)
        shot("icon-04-add-dialog", after: 2.5)
        print("TREE add\n\(safari.debugDescription)")
        let ok = any(confirm, in: safari, .button)
        guard ok.waitForExistence(timeout: 6) else { lost("add", in: safari); return XCTFail("no «Add»") }
        press(ok)
        pause(2)

        XCUIDevice.shared.press(.home)
        shot("icon-05-home-screen", after: 2)
        print("TREE springboard\n\(springboard.debugDescription)")
        let icon = springboard.icons.matching(NSPredicate(format: "label CONTAINS 'DEUS'")).firstMatch
        guard icon.waitForExistence(timeout: 10) else { lost("icon", in: springboard); return XCTFail("no DEUS icon on the Home Screen") }
        press(icon)
        shot("icon-06-opening", after: 0.4)
        shot("icon-07-opened", after: 4)
    }
}
