import XCTest

/// The app in Safari itself, as somebody sees it who stays in the browser.
final class SafariWalk: Look {

    func test1_LoginToHome() {
        safari.launch()
        open(Given.app)
        var start = arrive(in: safari)
        if start == "ip_back_h" {   // the walk to the Home Screen was here before
            shot("safari-00-icon-there")
            press("ip_again", in: safari)
            start = arrive(in: safari)
        }
        if start == "ip_h" {
            pause(3)
            closeSafarisTip()
            shot("safari-00-guide")
            if thing(text("ip_other"), in: safari, .button).exists {
                press("ip_other", in: safari); shot("safari-00-other-bars", after: 1)
                safari.swipeDown()
            }
            press("ip_stay", in: safari)
        }
        see("login_btn", in: safari, 60)
        closeSafarisTip()
        shot("safari-01-login", after: 1)
        dark(); shot("safari-02-login-dark", after: 1.5); light()
        press("login_btn", in: safari)
        shot("safari-03-to-telegram", after: 4)
        answerAlert("safari-03-no-telegram", in: safari)
        if !thing(text("login_code_h"), in: safari).exists { open(Given.app) }
        if first(of: ["login_code_h", "ip_h"], in: safari, 30) == "ip_h" { press("ip_stay", in: safari) }
        see("login_code_h", in: safari, 30)
        shot("safari-04-code", after: 2)
        let field = safari.webViews.textFields.firstMatch
        press(field)
        field.typeText("000000")
        see("login_wrong", in: safari)
        shot("safari-05-wrong-code")
        press(field)
        field.typeText("123456")
        see("tab_progress", in: safari, 30)
        shot("safari-06-home", after: 2)
        dark(); shot("safari-07-home-dark", after: 1.5); light()
        tree("safari-07-home", of: safari)
    }

    /// The one link for everybody (app/get/): on an iPhone it leads on to the way onto the Home Screen.
    func test2_TheLinkForEverybody() throws {
        try XCTSkipIf(Given.texts["ip_h"] == nil, "this app has no app/get/ yet")
        safari.launch()
        open("\(Given.app)get/")
        shot("safari-10-get", after: 6)
        tree("safari-10-get", of: safari)
        note("app/get/ on an iPhone shows: \(first(of: ["ip_h", "ip_back_h", "login_btn", "tab_progress"], in: safari, 20) ?? "something else")")
        shot("safari-11-get-later", after: 1)
    }

    /// «Open in Safari» in Telegram's own browser (app/install.js): an address that begins with x-safari-https. A simulator
    /// has no Telegram; that iOS knows the address, starts Safari with it and keeps its end (#safari) can be seen here.
    func test3_OpenInSafariFromAnotherApp() throws {
        try XCTSkipIf(Given.texts["ip_h"] == nil, "this app has no guide yet")
        safari.terminate()
        XCUIDevice.shared.press(.home); pause(1)
        open("x-safari-\(Given.app)#safari")
        answerAlert("safari-20-question", in: springboard)
        XCTAssertTrue(safari.wait(for: .runningForeground, timeout: 20), "Safari did not open")
        let found = arrive(in: safari)
        shot("safari-20-from-another-app", after: 1.5)
        note("x-safari-https opens Safari with: \(found)")
    }
}
