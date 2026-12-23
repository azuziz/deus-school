import XCTest

/// «Paste the code» in Safari itself: whoever taps the button must see something happen. The stand-in listens to the page
/// (watch=on): which taps reach it and what the clipboard answers is in log/mock.log.
final class Paste: Look {

    private let bubbles = ["Paste", "Einsetzen", "Einfügen", "Вставить", "Allow Paste", "Einsetzen erlauben", "Разрешить вставку"]

    private func page(_ key: String) -> XCUIElement {
        safari.webViews.descendants(matching: .button).matching(NSPredicate(format: "label CONTAINS %@", text(key))).firstMatch
    }

    /// The code screen in a page that was opened just now.
    private func codeScreen(_ switches: String) {
        mock("watch=on&\(switches)")
        open(Given.app)
        if arrive(in: safari) != "login_code_h" {
            start(login: true)
            press("login_btn", in: safari)
            pause(5)
            answerAlert("paste-no-telegram", in: safari, 2)
            open(Given.app)
        }
        see("login_code_h", in: safari, 30)
        pause(3)
    }

    private func tap(_ name: String) {
        shot("\(name)-before", after: 0)
        press(page("ip_paste"))
        shot("\(name)-tapped", after: 1.2)
        let bubble = any(bubbles, in: safari)
        let asks = bubble.exists
        if asks { press(bubble) }
        let said = first(of: ["ip_paste_none", "ip_paste_no", "login_done", "tab_progress"], in: safari, 11)
        note("paste \(name): iOS asks: \(asks), then: \(said ?? "nothing")")
        shot("\(name)-after", after: 0)
        if said == nil { XCTFail("«Paste the code» says nothing (\(name))") }
    }

    override func setUp() { super.setUp(); continueAfterFailure = true }

    /// Sophie's code is there, the page has put the cursor into the field by itself.
    func test1_CodeIsThere() { codeScreen("wait=1"); hand("paste?hallo"); tap("paste-1"); tap("paste-1b") }

    /// The code isn't there yet: nobody has touched the field.
    func test2_CodeIsNotThereYet() { codeScreen("wait=600"); hand("paste?hallo"); tap("paste-2"); tap("paste-2b") }

    /// Somebody has tapped on the page before.
    func test3_AfterAnotherTap() {
        codeScreen("wait=1"); hand("paste?hallo")
        press(thing(text("login_code_b"), in: safari)); pause(1)
        tap("paste-3")
    }

    /// Back from another app, as from Telegram.
    func test4_BackFromAnotherApp() {
        codeScreen("wait=1")
        XCUIDevice.shared.press(.home); hand("paste?hallo"); pause(1)
        safari.activate(); pause(2)
        tap("paste-4")
    }

    /// The real code: it logs in.
    func test5_TheCode() { codeScreen("wait=1"); hand("paste?123456"); tap("paste-5") }
}
