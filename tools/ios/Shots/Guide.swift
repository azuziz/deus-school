import XCTest

/// Lane A's screens in real Safari: the guide onto the Home Screen, staying in the browser instead, «Get the app».
/// Nobody logs in here, so the walk onto the Home Screen (HomeScreen.swift) starts like a new student's.
final class Guide: Look {

    /// A button of the page itself: Safari has a «Back» of its own.
    private func page(_ key: String) -> XCUIElement {
        safari.webViews.descendants(matching: .button).matching(NSPredicate(format: "label CONTAINS %@", text(key))).firstMatch
    }

    func test1_ThreeStepsAndWhatIsBehindThem() {
        safari.launch()
        open(Given.app)
        // a walk before this one may have left Safari already: then the page first asks whether the icon is there
        if first(of: ["ip_h", "ip_back_h"], in: safari, 90) == "ip_back_h" { press("ip_again", in: safari) }
        see("ip_h", in: safari)
        shot("guide-01-first-visit", after: 3)   // a new Safari puts its own bubble over the lower part
        closeSafarisTip()
        shot("guide-02-steps", after: 1)
        tree("guide-02-steps", of: safari)
        dark(); shot("guide-03-steps-dark", after: 1.5); light(); pause(1)
        press(page("ip_other"))
        see("ip_which_h", in: safari)
        shot("guide-04-which", after: 1)
        press(page("ip_which_no"))
        see("ip_out_h", in: safari)
        shot("guide-05-over-to-safari", after: 1.5)
    }

    /// Away for a moment and back: the page asks for the icon.
    func test2_BackAgain() {
        open(Given.app + "get/")
        see("ip_h", in: safari, 40)
        XCUIDevice.shared.press(.home); pause(4)
        note("on the Home Screen, Safari is \(safari.state.rawValue) (2, 3 = behind)")
        safari.activate()
        see("ip_back_h", in: safari)
        shot("guide-06-back-again", after: 1.5)
        press(page("ip_again"))
        see("ip_h", in: safari)
    }

    func test3_StayInTheBrowser() {
        open(Given.app + "get/")
        see("ip_h", in: safari, 40)
        press(page("ip_stay"))
        see("login_btn", in: safari)
        shot("guide-07-stay", after: 1.5)
        press(page("login_btn"))
        shot("guide-08-telegram-page", after: 5)
        open(Given.app)
        see("login_code_h", in: safari, 30)
        // «Paste the code» with something else on the clipboard (nobody logs in here). Before the keyboard: with it open the
        // phone describes the page at its old place, and a tap goes past the button.
        hand("paste?hallo")
        press(page("ip_paste"))
        shot("guide-09-paste", after: 1.5)       // iOS asks with a little «Paste» of its own
        tree("guide-09-paste", of: safari)
        let bubble = any(["Paste", "Einsetzen", "Einfügen", "Вставить"], in: safari)
        if bubble.waitForExistence(timeout: 2) { note("Safari asks before pasting: «\(bubble.label)»"); press(bubble) }
        // «nothing copied yet», or «that didn't work» when the phone refuses or its clipboard hangs: but never silence
        if let said = first(of: ["ip_paste_none", "ip_paste_no"], in: safari, 14) { note("after «Paste the code»: \(said)") }
        else { lost("ip_paste_none", in: safari); XCTFail("«Paste the code» says nothing") }
        shot("guide-10-no-code")
        press(safari.webViews.textFields.firstMatch)
        shot("guide-11-keyboard", after: 2.5)
        press(page("login_back"))
        if !page("ip_stay").waitForExistence(timeout: 2) { press(page("login_back")) }
        see("ip_h", in: safari)
    }
}
