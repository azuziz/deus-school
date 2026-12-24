import XCTest

/// What the run script (tools/ios/run.sh) hands over; xcodebuild passes TEST_RUNNER_X on as X.
enum Given {
    static let all = ProcessInfo.processInfo.environment
    /// The folder on the Mac for the pictures (a simulator's app may write there).
    static let shots = URL(fileURLWithPath: all["SHOTS"] ?? NSTemporaryDirectory())
    /// The app's address: the real one, answered by the stand-in for the bot (tools/mock).
    static let app = all["APP_URL"] ?? "http://localhost:8793/app/?login"
    /// The stand-in itself, for its switches (/mock/set?...).
    static let mock = all["MOCK_URL"] ?? "http://localhost:8793"
    /// The Mac's hand on this phone (tools/ios/hand.mjs): light and dark, text size, clipboard.
    static let hand = all["HAND_URL"]
    /// The app's texts in the phone's language, by key (written from app/i18n.js, so a changed text needs no change here).
    static let texts: [String: String] = {
        guard let path = all["TEXTS"], let data = FileManager.default.contents(atPath: path) else { return [:] }
        return (try? JSONSerialization.jsonObject(with: data)) as? [String: String] ?? [:]
    }()
}

/// The base of every walk: pictures, the app's texts, taps that also work on a web page.
class Look: XCTestCase {

    let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
    let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    override func setUp() {
        super.setUp()
        continueAfterFailure = false
        light()
        mock("answer=ok&for=api&wait=1&login=open&page=app")
    }

    // ---- pictures

    func shot(_ name: String, after seconds: Double = 0.8) {
        pause(seconds)
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: Given.shots.appendingPathComponent("\(name).png"))
    }

    /// The screen as the phone describes it to a screen reader, as a text file next to the pictures.
    func tree(_ name: String, of app: XCUIApplication) {
        try? app.debugDescription.write(to: Given.shots.appendingPathComponent("\(name).tree.txt"), atomically: true, encoding: .utf8)
    }

    /// What a walk did not manage: a picture and the tree, so the result explains itself.
    func lost(_ what: String, in app: XCUIApplication) {
        shot("lost-\(what)")
        tree("lost-\(what)", of: app)
        print("LOST \(what)")
    }

    func note(_ line: String) { print("NOTE \(line)") }

    func pause(_ seconds: Double) { if seconds > 0 { RunLoop.current.run(until: Date().addingTimeInterval(seconds)) } }

    /// What the phone looks like right now: only a real change needs the Mac. A new phone is light.
    private static var isDark = false
    func light() { if Look.isDark, hand("look?light") { Look.isDark = false } }
    func dark() { if !Look.isDark, hand("look?dark") { Look.isDark = true } }

    /// Something only the Mac can do to this phone, see tools/ios/hand.mjs.
    @discardableResult
    func hand(_ order: String) -> Bool {
        guard let address = Given.hand else { note("no hand for \(order)"); return false }
        return fetch("\(address)/\(order)") || fetch("\(address)/\(order)")
    }

    // ---- the app's texts

    func text(_ key: String) -> String {
        guard let found = Given.texts[key], !found.isEmpty else { XCTFail("no text \(key) in app/i18n.js"); return key }
        return found
    }

    /// Anything on the screen that carries these words (a long text by its beginning, one with «{n}» up to it). The app keeps
    /// a dash on the line of the word before it (keepDash in app.js): then there is a no-break space in front of it.
    func thing(_ words: String, in app: XCUIApplication, _ type: XCUIElement.ElementType = .any) -> XCUIElement {
        let start = String((words.components(separatedBy: "{").first ?? words).prefix(50)).trimmingCharacters(in: .whitespaces)
        let kept = start.replacingOccurrences(of: " —", with: "\u{00A0}—").replacingOccurrences(of: " –", with: "\u{00A0}–")
        return app.descendants(matching: type).matching(NSPredicate(format: "label CONTAINS %@ OR label CONTAINS %@", start, kept)).firstMatch
    }

    /// The first of Apple's own buttons that is called one of these words (or has it as its hidden name).
    func any(_ words: [String], in app: XCUIApplication, _ type: XCUIElement.ElementType = .any) -> XCUIElement {
        app.descendants(matching: type).matching(NSPredicate(format: "label IN %@ OR identifier IN %@", words, words)).firstMatch
    }

    @discardableResult
    func see(_ key: String, in app: XCUIApplication, _ seconds: Double = 20) -> XCUIElement {
        let found = thing(text(key), in: app)
        if !found.waitForExistence(timeout: seconds) {
            lost(key, in: app)
            XCTFail("«\(text(key))» (\(key)) did not appear")
        }
        return found
    }

    func press(_ element: XCUIElement) {
        if element.isHittable { element.tap() } else { element.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap() }
    }

    func press(_ key: String, in app: XCUIApplication) { press(see(key, in: app)) }

    // ---- the stand-in for the bot

    /// Its switches, see tools/mock/README.md: answer=ok|slow|error|silent|down, seconds, login=open|closed ...
    func mock(_ switches: String) { fetch("\(Given.mock)/mock/set?\(switches)") }

    /// A helper that does not answer is noted; it never stops a walk.
    @discardableResult
    private func fetch(_ address: String) -> Bool {
        guard let url = URL(string: address) else { return false }
        let done = XCTestExpectation(description: address)
        var status = 0, problem = "too slow"
        let task = URLSession.shared.dataTask(with: url) { _, answer, error in
            status = (answer as? HTTPURLResponse)?.statusCode ?? 0
            problem = error?.localizedDescription ?? ""
            done.fulfill()
        }
        task.resume()
        _ = XCTWaiter().wait(for: [done], timeout: 15)
        if status != 200 { task.cancel(); print("NOTE no answer from \(address): \(status) \(problem)") }
        return status == 200
    }

    // ---- Safari

    func open(_ address: String) {
        guard let url = URL(string: address) else { return XCTFail("bad address \(address)") }
        XCUIDevice.shared.system.open(url)
    }

    /// A new Safari explains its «···» button in a bubble over the page, exactly where our button is. (By its hidden name:
    /// the «×» that stops a loading page is called «Close» as well.)
    func closeSafarisTip() {
        for question in [springboard.alerts.firstMatch, safari.alerts.firstMatch] where question.exists {   // in some countries a new Safari first asks for the search engine
            note("asked at Safari's first start: \(question.label)")
            shot("safaris-question", after: 0)
            press(question.buttons.element(boundBy: max(0, question.buttons.count - 1))); pause(1)
        }
        let close = safari.buttons["xmark.circle.fill"].firstMatch
        if close.waitForExistence(timeout: 4) { shot("safaris-tip", after: 0); press(close); pause(0.6) }
    }

    /// The page in Safari, once it is really there: the way onto the Home Screen (app/install.js) or, in an app without it,
    /// the login. Says which.
    @discardableResult
    func arrive(in app: XCUIApplication, _ seconds: Double = 90) -> String {
        guard let found = first(of: ["ip_h", "ip_back_h", "login_btn", "login_code_h", "tab_progress"], in: app, seconds) else {
            lost("page", in: app)
            XCTFail("the page did not open")
            return ""
        }
        return found
    }

    /// The first of these texts that shows up; nil when none does in time. A busy Mac can hang in one of these questions for a
    /// minute, so there is always one more full round after the end.
    func first(of keys: [String], in app: XCUIApplication, _ seconds: Double) -> String? {
        let end = Date().addingTimeInterval(seconds)
        while true {
            let last = Date() >= end
            for key in keys where Given.texts[key] != nil { if thing(text(key), in: app).exists { return key } }
            if last { return nil }
            pause(0.5)
        }
    }

    /// The code is typed or pasted: on to the home screen. When the line is bad the app gives up after 12 seconds, keeps the digits
    /// and offers «Try again» (app.js, LOGIN_LIMIT): tapped as a student would, and noted.
    func getIn(_ app: XCUIApplication) {
        for _ in 0..<3 {
            guard first(of: ["tab_progress", "retry"], in: app, 30) == "retry" else { break }
            note("no connection while the code was on its way: «\(text("retry"))» tapped")
            shot("code-try-again", after: 0)
            press("retry", in: app)
            if first(of: ["tab_progress"], in: app, 13) != nil { break }
        }
        see("tab_progress", in: app, 30)
    }

    /// From wherever the walks before have left Safari to the page for new students («Three steps …») or, with `login`, on to
    /// the login in the browser. An app without the guide has only the login.
    func start(login: Bool) {
        for _ in 0..<5 {
            switch arrive(in: safari) {
            case "ip_h": if !login { return }; press("ip_stay", in: safari)
            case "ip_back_h": press("ip_again", in: safari)
            case "login_code_h": press("login_back", in: safari)
            default: return
            }
            pause(1.5)
        }
    }

    /// Whatever a phone puts over the app («Safari cannot open the page …», a permission, a page's own question): a picture, its
    /// words, the last button. Safari draws some of them into the page itself, also in a Home Screen app: those are no alerts to iOS.
    @discardableResult
    func answerAlert(_ name: String, in app: XCUIApplication, _ seconds: Double = 4) -> Bool {
        let end = Date().addingTimeInterval(seconds)
        repeat {
            for question in [app.otherElements["SFDialogView"].firstMatch, app.alerts.firstMatch, springboard.alerts.firstMatch] where question.exists {
                shot(name, after: 0.4)
                let buttons = question.buttons.allElementsBoundByIndex
                let words = (question.staticTexts.allElementsBoundByIndex + question.textViews.allElementsBoundByIndex).map(\.label).filter { !$0.isEmpty }
                note("\(name): \(words.joined(separator: " | ")) [\(buttons.map(\.label).joined(separator: ", "))]")
                if let last = buttons.last { press(last) }
                pause(1)
                return true
            }
            pause(0.5)
        } while Date() < end
        return false
    }
}
