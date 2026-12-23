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
        XCUIDevice.shared.orientation = .portrait
        light()
        mock("answer=ok&wait=1&login=open")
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

    func light() { XCUIDevice.shared.appearance = .light }
    func dark() { XCUIDevice.shared.appearance = .dark }

    // ---- the app's texts

    func text(_ key: String) -> String {
        guard let found = Given.texts[key], !found.isEmpty else { XCTFail("no text \(key) in app/i18n.js"); return key }
        return found
    }

    /// Anything on the screen that carries these words (a long text by its beginning, one with «{n}» up to it).
    func thing(_ words: String, in app: XCUIApplication, _ type: XCUIElement.ElementType = .any) -> XCUIElement {
        let start = String((words.components(separatedBy: "{").first ?? words).prefix(50)).trimmingCharacters(in: .whitespaces)
        return app.descendants(matching: type).matching(NSPredicate(format: "label CONTAINS %@", start)).firstMatch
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
    func mock(_ switches: String) {
        guard let url = URL(string: "\(Given.mock)/mock/set?\(switches)") else { return }
        let done = expectation(description: "mock \(switches)")
        URLSession.shared.dataTask(with: url) { _, answer, error in
            if (answer as? HTTPURLResponse)?.statusCode != 200 { print("NOTE the stand-in did not answer: \(String(describing: error))") }
            done.fulfill()
        }.resume()
        wait(for: [done], timeout: 20)
    }

    // ---- Safari

    func open(_ address: String) {
        guard let url = URL(string: address) else { return XCTFail("bad address \(address)") }
        XCUIDevice.shared.system.open(url)
    }

    /// A new Safari explains its «···» button in a bubble over the page, exactly where our button is.
    func closeSafarisTip() {
        let close = any(["Close", "Schließen", "Закрыть"], in: safari, .button)
        if close.waitForExistence(timeout: 4) { press(close); pause(0.6) }
    }
}
