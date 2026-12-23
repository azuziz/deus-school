import XCTest

/// The app in Safari, as somebody sees it who opens the link.
final class SafariWalk: Look {

    func test1_LoginToHome() {
        safari.launch()
        open(Given.app)
        see("login_btn", in: safari, 60)
        shot("safari-01-login")
        dark(); shot("safari-02-login-dark"); light()
        print("TREE login\n\(safari.debugDescription)")
        press("login_btn", in: safari)
        shot("safari-03-telegram-link", after: 4)
        open(Given.app)
        see("login_code_h", in: safari, 30)
        shot("safari-04-code")
        let field = safari.textFields.firstMatch
        press(field)
        shot("safari-05-code-keyboard", after: 1.5)
        field.typeText("000000")
        see("login_wrong", in: safari)
        shot("safari-06-wrong-code")
        press(field)
        field.typeText("123456")
        see("tab_progress", in: safari, 30)
        shot("safari-07-home", after: 2)
        dark(); shot("safari-08-home-dark"); light()
        print("TREE home\n\(safari.debugDescription)")
    }
}
