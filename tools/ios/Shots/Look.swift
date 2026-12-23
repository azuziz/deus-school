import XCTest

/// What the run script (tools/ios/run.sh) hands over; xcodebuild passes TEST_RUNNER_X on as X.
enum Given {
    static let all = ProcessInfo.processInfo.environment
    /// The folder on the Mac for the pictures (a simulator's app may write there).
    static let shots = all["SHOTS"] ?? NSTemporaryDirectory()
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
        let png = XCUIScreen.main.screenshot().pngRepresentation
        try? png.write(to: URL(fileURLWithPath: Given.shots).appendingPathComponent("\(name).png"))
    }

    /// What a test did not manage: a picture and the tree of the screen, so the log explains itself.
    func lost(_ what: String, in app: XCUIApplication) {
        shot("lost-\(what)")
        print("LOST \(what)\n\(app.debugDescription)")
    }

    func note(_ line: String) { print("NOTE \(line)") }

    func pause(_ seconds: Double) { if seconds > 0 { RunLoop.current.run(until: Date().addingTimeInterval(seconds)) } }

    func light() { if #available(iOS 15, *) { XCUIDevice.shared.appearance = .light } }
    func dark() { if #available(iOS 15, *) { XCUIDevice.shared.appearance = .dark } }

    // ---- the app's texts

    func text(_ key: String) -> String {
        guard let found = Given.texts[key], !found.isEmpty else { XCTFail("no text \(key) in app/i18n.js"); return key }
        return found
    }

    /// Anything on the screen that carries this text (a long one by its beginning, a text with «{n}» up to it).
    func thing(_ words: String, in app: XCUIApplication, _ type: XCUIElement.ElementType = .any) -> XCUIElement {
        let start = String((words.components(separatedBy: "{").first ?? words).prefix(60)).trimmingCharacters(in: .whitespaces)
        return app.descendants(matching: type).matching(NSPredicate(format: "label CONTAINS %@", start)).firstMatch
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
        URLSession.shared.dataTask(with: url) { _, _, _ in done.fulfill() }.resume()
        wait(for: [done], timeout: 15)
    }

    func open(_ address: String) {
        guard let url = URL(string: address) else { return XCTFail("bad address \(address)") }
        XCUIDevice.shared.system.open(url)
    }
}
