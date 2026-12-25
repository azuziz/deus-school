import UIKit
import XCTest

/// What a walk needs in the app behind the icon: closing and opening it, how long a start took, the log-in, an exercise. HomeScreen1 has
/// to run first, it puts the icon there. The page tells the stand-in what happens to it (watch=on, tools/mock), and the walk reads it there:
/// that is exact to a tenth of a second, and it works while the page stands still or the phone has «no internet» (only the walk's own
/// questions to the stand-in still get through then).
class Behind: Look {

    let icon = XCUIApplication(bundleIdentifier: "com.apple.webapp")

    override func setUp() {
        super.setUp()
        continueAfterFailure = true   // what went wrong is written down, and what comes after it is worth seeing too
        mock("watch=on")
    }

    // ---- closed and opened

    private var picture: XCUIElement {
        springboard.icons.matching(NSPredicate(format: "label CONTAINS 'DEUS'")).firstMatch
    }

    /// Closed for good, like somebody who throws it out of the list of open apps.
    func close() {
        icon.terminate()
        XCUIDevice.shared.press(.home)
        pause(1)
    }

    /// A finger on the icon. Says when it came down; nil without an icon.
    func tapThePicture() -> Date? {
        for _ in 0..<3 where !(picture.exists && picture.isHittable) { springboard.swipeLeft(); pause(0.8) }
        guard picture.exists else {
            lost("icon", in: springboard)
            XCTFail("no DEUS icon on the Home Screen: HomeScreen1 has to run first")
            return nil
        }
        let place = picture.frame, at = Date()
        finger(place.midX, place.midY)
        return at
    }

    /// One start: `total` milliseconds from the finger to the first screen of the app, `own` of them in the page itself (the rest is iOS opening
    /// the program). `screen`: what was drawn, `opened`: the page's first words, `runs`: which app.js.
    struct Start { let tapped: Date; let total: Int; let own: Int; let screen: String; let opened: String }

    private func number(_ text: String) -> Double { Double(text.prefix(while: { $0 != " " })) ?? 0 }

    /// Closed, opened by its icon, and a screen is there. nil when nothing was drawn in time; there is a picture of what was there instead.
    @discardableResult
    func openApp(_ name: String, within seconds: Double = 25) -> Start? {
        close()
        guard let tapped = tapThePicture() else { return nil }
        let start = drawn(since: tapped, within: seconds)
        if let start {
            note("\(name): \(start.screen) after \(start.total) ms, \(start.own) ms of them in the page")
        } else {
            shot("\(name)-nothing", after: 0)
            note("\(name): no screen of ours after \(Int(seconds)) s")
        }
        return start
    }

    func drawn(since tapped: Date, within seconds: Double) -> Start? {
        let end = Date().addingTimeInterval(seconds)
        while true {
            let last = Date() >= end, said = heard(since: tapped)
            let first = said.first(where: { (line: Line) -> Bool in line.text.contains("opened /app") })
            let screen = said.first(where: { (line: Line) -> Bool in
                line.text.contains(" screen: ") && !["nothing yet", "the mark", "waiting"].contains(where: { line.text.hasSuffix("screen: \($0)") })
            })
            if let first, let screen {
                let began = Double(first.text.components(separatedBy: "began at ").last ?? "") ?? 0, own = number(screen.text) * 1000
                return Start(tapped: tapped, total: Int(began + own - tapped.timeIntervalSince1970 * 1000), own: Int(own),
                             screen: screen.text.components(separatedBy: " screen: ").last ?? "", opened: first.text)
            }
            if last { return nil }
            pause(0.4)
        }
    }

    /// The page the worker has kept may still be one without the watch: then the new one comes with the next start.
    @discardableResult
    func openWatched(_ name: String) -> Bool {
        for _ in 1...4 { if openApp(name, within: 15) != nil { return true } }
        lost("\(name)-watch", in: icon)
        XCTFail("\(name): the page never told anything")
        return false
    }

    /// The last thing the page has said about this, "" when nothing: «screen», «offline mark», «waits here», «on the phone» ...
    func now(_ what: String) -> String { (mockLog(since: Date())["last"] as? [String: Any])?[what] as? String ?? "" }

    // ---- the log-in

    /// To the page for the code, from wherever the app has opened logged out. There is no Telegram on this iPhone, so iOS complains first.
    func toTheCode(_ name: String) -> Bool {
        let login = thing(text("login_btn"), in: icon), code = thing(text("login_code_h"), in: icon)
        for _ in 0..<20 where !(login.exists || code.exists) { pause(0.5) }
        if login.exists {
            press(login)
            pause(3)
            answerAlert("\(name)-no-telegram", in: icon, 3)
            let done = any(["Done", "Fertig", "Готово"], in: icon, .button)
            if done.exists { press(done); pause(1) }
        }
        guard code.waitForExistence(timeout: 15) else {
            lost("\(name)-code", in: icon)
            XCTFail("\(name): the page for the code didn't come")
            return false
        }
        return true
    }

    /// The code by hand, as whoever doesn't want to paste. True once the app is in.
    @discardableResult
    func typeTheCode(_ name: String) -> Bool {
        let from = Date(), field = icon.textFields.firstMatch
        press(field)
        pause(1)
        shot("\(name)-keyboard", after: 0)
        field.typeText("123456")
        let there = hear([" screen: home"], since: from, 25) != nil
        note("\(name): the code was typed, \(there ? "home is there" : "but home didn't come")")
        if !there { lost("\(name)-typed", in: icon); XCTFail("\(name): the typed code didn't lead home") }
        return there
    }

    /// Logged in, whatever the walk before has left behind: closed, opened, and if need be the code typed.
    func makeSureWeAreIn(_ name: String) -> Bool {
        guard openWatched(name) else { return false }
        pause(1.5)
        if ["the log-in", "the code"].contains(now("screen")) { return toTheCode(name) && typeTheCode(name) }
        return true
    }

    // ---- in the app

    /// A button of the app by its words.
    func button(_ words: String, exact: Bool = true) -> XCUIElement {
        icon.buttons.matching(NSPredicate(format: exact ? "label == %@" : "label CONTAINS %@", words)).firstMatch
    }

    /// Tapped, once the page is scrolled to where a finger reaches it.
    @discardableResult
    func tap(_ key: String, words: String? = nil, exact: Bool = true) -> Bool {
        let said = words ?? text(key), one = button(said, exact: exact)
        guard one.waitForExistence(timeout: 12) else {
            lost("button-\(key)", in: icon)
            XCTFail("no button «\(said)» (\(key))")
            return false
        }
        bring(one)
        press(one)
        return true
    }

    func bring(_ one: XCUIElement) {
        let bottom = icon.frame.height - 100
        for _ in 0..<10 {
            let y = one.frame.midY
            if one.isHittable || (y > 90 && y < bottom) { return }
            if y <= 90 { icon.swipeDown(velocity: .slow) } else { icon.swipeUp(velocity: .slow) }
            pause(0.8)
        }
    }

    /// The app opens where the student has been: back from there to the first screen.
    @discardableResult
    func toTheFirstScreen() -> Bool {
        let tab = button(text("tab_school")), learn = button(text("tab_learn")), back = any(["Back", text("done_back")], in: icon, .button)
        for _ in 0..<30 {
            if tab.exists {
                if now("screen") != "home" { press(learn); pause(0.6) }
                if now("screen") == "home" { icon.swipeDown(velocity: .fast); pause(0.6); return true }
            } else if back.exists { press(back) }
            pause(0.7)
        }
        lost("first-screen", in: icon)
        XCTFail("the app's first screen didn't come")
        return false
    }

    /// Verb cards, every one known at once, up to the result. `mistakes`: the two of the student's own mistakes, else the cards of level 1.
    /// Says when the last card was tapped; nil when the exercise has no end.
    func exercise(mistakes: Bool) -> Date? {
        guard toTheFirstScreen(), tap("verbs", exact: false) else { return nil }
        if mistakes { guard tap("mistakes", exact: false) else { return nil } }
        else { guard tap("level", words: "\(text("level")) 1", exact: false), tap("mode_cards", exact: false) else { return nil } }
        let show = button(text("show")), known = button(text("rate_good"))
        var last: Date?
        for _ in 0..<12 {
            for _ in 0..<20 where !show.exists { if now("screen") == "a result" { return last }; pause(0.2) }
            guard show.exists else { break }
            press(show)
            guard known.waitForExistence(timeout: 8) else { break }
            last = Date()
            press(known)
            pause(0.3)
            if now("screen") == "a result" { return last }
        }
        lost("exercise", in: icon)
        XCTFail("the exercise has no end")
        return nil
    }

    // ---- results

    /// The ids of the results that have waited on this phone since then, by the page's word.
    func waited(since: Date) -> Set<String> {
        var found = Set<String>()
        for line in heard(since: since) where line.text.contains(" waits here: ") {
            for one in (line.text.components(separatedBy: " waits here: ").last ?? "").components(separatedBy: ", ") {
                let words = one.components(separatedBy: " ")
                if words.count == 2 { found.insert(words[1]) }
            }
        }
        return found
    }

    /// The results the bot has got and taken since then: id and time, also one that came twice.
    func taken(since: Date) -> [(id: String, at: Date)] {
        let calls = mockLog(since: since)["calls"] as? [[String: Any]] ?? []
        var found: [(id: String, at: Date)] = []
        for call in calls {
            guard let id = call["rid"] as? String, call["status"] as? Int == 200, let at = Look.clock.date(from: call["at"] as? String ?? ""), at >= since else { continue }
            found.append((id: id, at: at))
        }
        return found
    }

    /// Waits until the bot has every one of these. Seconds since `from`; nil when some are still missing in the end.
    func arrived(_ ids: Set<String>, from: Date, within seconds: Double) -> Double? {
        let end = Date().addingTimeInterval(seconds)
        while true {
            let last = Date() >= end, there = taken(since: from), all = Set(there.map { $0.id })
            if ids.isSubset(of: all), let latest = there.map({ $0.at }).max() { return latest.timeIntervalSince(from) }
            if last { return nil }
            pause(0.5)
        }
    }
}
