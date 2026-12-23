import XCTest

/// The app in Safari itself, as somebody sees it who stays in the browser.
final class SafariWalk: Look {

    func test1_LoginToHome() {
        safari.launch()
        open(Given.app)
        see("login_btn", in: safari, 60)
        closeSafarisTip()
        shot("safari-01-login")
        dark(); shot("safari-02-login-dark", after: 1.5); light()
        press("login_btn", in: safari)
        shot("safari-03-to-telegram", after: 5)
        tree("safari-03-to-telegram", of: safari)
        open(Given.app)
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
}
