import UIKit
import XCTest

/// The evening reminder on an iPhone (app/today.js, app/platform.js). Whoever taps «on the phone» has to get an answer from the app every
/// time: the reminder comes here, or Sophie keeps writing in Telegram. Never buttons that stay grey, whatever iOS and Apple say.
///
/// The page tells the stand-in what iOS was asked, what it said and after how long, and how the choice looked then (tools/mock, remind=ask
/// and watch=on). The walk reads it there: the message at the bottom is gone after three seconds, that is too fast for Apple's tool.
///
/// The English iPhone says no to iOS's own question, the others allow it. iOS asks only once, so the iPhone with the old iOS is asked under
/// an exercise, the way most students will meet it, and the others in the settings.
/// Runs only when asked for by name, after the walk that puts the icon there and logs in:
///     iphones: small:ru@macos-15/HomeScreen1+Bell
final class Bell: Look {

    private let icon = XCUIApplication(bundleIdentifier: "com.apple.webapp")
    private var allows: Bool { text("rem_off") != "Off" }
    private var old: Bool { ProcessInfo.processInfo.operatingSystemVersion.majorVersion < 26 }

    override func setUp() {
        super.setUp()
        continueAfterFailure = true   // what went wrong is written down, the pictures after it are worth having too
    }

    // ---- what the stand-in has written down: the app's calls, and what the page tells

    private struct Told { var calls: [[String: Any]] = []; var heard: [String] = [] }

    private func told() -> Told {
        guard let url = URL(string: "\(Given.mock)/mock/log") else { return Told() }
        let done = XCTestExpectation(description: "log")
        var found = Data()
        let task = URLSession.shared.dataTask(with: url) { data, _, _ in
            found = data ?? Data()
            done.fulfill()
        }
        task.resume()
        _ = XCTWaiter().wait(for: [done], timeout: 15)
        let all = (try? JSONSerialization.jsonObject(with: found)) as? [String: Any] ?? [:]
        let lines = all["heard"] as? [[String: Any]] ?? []
        return Told(calls: all["calls"] as? [[String: Any]] ?? [], heard: lines.compactMap { $0["line"] as? String })
    }

    /// The choices the app has told the bot since then: «place», and «address» with the name of the push service.
    private func choices(since before: Told) -> [[String: Any]] {
        let calls = told().calls.dropFirst(before.calls.count)
        return calls.compactMap { call -> [String: Any]? in
            guard let action = call["action"] as? String, action == "remind_set" else { return nil }
            guard let choice = call["remind"] as? [String: Any], choice["place"] != nil else { return nil }
            return choice
        }
    }

    /// How the choice looks to the student, by the page's last word about it.
    private func looks(since before: Told = Told()) -> String {
        told().heard.dropFirst(before.heard.count).last { $0.contains("reminder, settings") } ?? ""
    }

    // ---- the app

    private var sign: XCUIElement {
        springboard.icons.matching(NSPredicate(format: "label CONTAINS 'DEUS'")).firstMatch
    }

    private func tapTheIcon() -> Bool {
        for _ in 0..<3 where !(sign.exists && sign.isHittable) { springboard.swipeLeft(); pause(0.8) }
        guard sign.exists else {
            lost("icon", in: springboard)
            XCTFail("no DEUS icon on the Home Screen: HomeScreen1 has to run first")
            return false
        }
        press(sign)
        return true
    }

    /// The app opens where the student has been: back from there to the first screen.
    private func toTheFirstScreen() -> Bool {
        let school = button(text("tab_school")), back = any(["Back", text("done_back")], in: icon, .button)
        for _ in 0..<40 {
            if school.exists { return true }
            if back.exists { press(back) }
            pause(1)
        }
        return false
    }

    /// Closed and opened again. The service worker shows the page it has kept and fetches the new one meanwhile, so the page that
    /// tells comes with the second start.
    private func openTheApp() -> Bool {
        for attempt in 1...6 {
            icon.terminate()
            XCUIDevice.shared.press(.home)
            pause(1.5)
            let before = told()
            guard tapTheIcon() else { return false }
            let end = Date().addingTimeInterval(20)
            while Date() < end {
                pause(1)
                let opened = told().heard.dropFirst(before.heard.count).contains { $0.contains("opened ") }
                if opened {
                    if toTheFirstScreen() { return true }
                    lost("home-screen", in: icon)
                    XCTFail("the app opened, but its first screen didn't come")
                    return false
                }
            }
            note("start \(attempt): still the page without the watch")
        }
        lost("watch", in: icon)
        XCTFail("the page never told anything")
        return false
    }

    /// A student who has never been asked.
    private func fresh() -> Bool {
        icon.terminate()
        pause(1)
        fetch("\(Given.mock)/mock/reset")
        mock("remind=ask&watch=on")
        return openTheApp()
    }

    /// A button of the app by its words.
    private func button(_ words: String, exact: Bool = true) -> XCUIElement {
        icon.buttons.matching(NSPredicate(format: exact ? "label == %@" : "label CONTAINS %@", words)).firstMatch
    }

    /// Tapped, once the page is scrolled to where a finger reaches it.
    @discardableResult
    private func tap(_ key: String, words: String? = nil, exact: Bool = true) -> Bool {
        let said = words ?? text(key)
        let one = button(said, exact: exact)
        guard one.waitForExistence(timeout: 15) else {
            lost("button-\(key)", in: icon)
            XCTFail("no button «\(said)» (\(key))")
            return false
        }
        bring(one)
        press(one)
        return true
    }

    private func bring(_ one: XCUIElement) {
        let bottom = icon.frame.height - 100
        for _ in 0..<10 {
            let y = one.frame.midY
            if one.isHittable || (y > 90 && y < bottom) { return }
            if y <= 90 { icon.swipeDown(velocity: .slow) } else { icon.swipeUp(velocity: .slow) }
            pause(0.8)
        }
    }

    private func openSettings() -> Bool {
        guard tap("tab_school"), tap("settings", exact: false) else { return false }
        let phone = button(text("rem_phone"))
        guard phone.waitForExistence(timeout: 15) else {
            lost("choice", in: icon)
            XCTFail("no choice for the reminder in the settings")
            return false
        }
        bring(phone)
        return true
    }

    // ---- a choice and its answer

    /// iOS's own question, if it is there: a picture, its words, the answer.
    private func answerIOS(_ name: String) -> Bool {
        for question in [springboard.alerts.firstMatch, icon.alerts.firstMatch, icon.otherElements["SFDialogView"].firstMatch] where question.exists {
            shot("\(name)-ios-asks", after: 0.6)
            let buttons = question.buttons.allElementsBoundByIndex
            let words = question.staticTexts.allElementsBoundByIndex.map(\.label).filter { !$0.isEmpty }
            note("\(name): iOS asks: \(words.joined(separator: " | ")) [\(buttons.map(\.label).joined(separator: ", "))]")
            let wanted = allows ? ["Allow", "Разрешить"] : ["Don’t Allow", "Don't Allow", "Не разрешать", "Запретить"]
            let found = buttons.first(where: { wanted.contains($0.label) })
            if let answer = found ?? (allows ? buttons.last : buttons.first) {
                note("\(name): answered with «\(answer.label)»")
                press(answer)
            }
            return true
        }
        return false
    }

    /// A choice was tapped: iOS's question gets its answer, should it come, and within 20 seconds the app has to say how it stands. In the
    /// settings the bot knows the choice then and no button is grey any more; under an exercise the question has become an answer.
    /// Says where the reminder comes from now, "" when there was no answer.
    @discardableResult
    private func answered(_ name: String, since before: Told, underAnExercise: Bool = false) -> String {
        var from = Date(), asked = false, waited = false, place = ""
        while Date().timeIntervalSince(from) < 20 {
            let choice = choices(since: before).last
            let now = looks(since: before)
            let ready = underAnExercise ? now.contains("answered with") : !now.contains("grey")
            if let chosen = choice?["place"] as? String, ready {
                place = chosen
                shot("\(name)-answer", after: 0.2)
                note("\(name): \(chosen), \(choice?["address"] as? String ?? "no address")")
                break
            }
            if !asked, answerIOS(name) {
                asked = true
                from = Date()
            } else if asked, !waited {
                waited = true
                shot("\(name)-waiting", after: 0)
            }
            pause(0.3)
        }
        pause(0.5)
        for line in told().heard.dropFirst(before.heard.count) where ["permission", "address", "message", "reminder"].contains(where: { line.contains($0) }) {
            note("\(name): \(line)")
        }
        if place.isEmpty {
            lost("\(name)-no-answer", in: icon)
            XCTFail("\(name): no answer from the app after 20 seconds")
        }
        return place
    }

    /// Did the app say this since then? (The message at the bottom, or the answer in the question's place.)
    private func said(_ key: String, since before: Told) -> Bool {
        told().heard.dropFirst(before.heard.count).contains { $0.contains(text(key)) }
    }

    /// Verb cards, every one known at once, up to the result.
    private func cards() -> Bool {
        let again = button(text("again")), show = button(text("show"))
        for _ in 0..<12 {
            for _ in 0..<20 where !(again.exists || show.exists) { pause(0.5) }
            if again.exists { return true }
            guard tap("show"), tap("rate_good") else { return false }
            pause(0.5)
        }
        lost("result", in: icon)
        XCTFail("the exercise has no end")
        return false
    }

    /// An exercise, the question under its result, «yes», the answer; after the next exercise nobody asks any more.
    private func theQuestion(_ name: String) {
        guard fresh(), tap("verbs", exact: false), tap("mistakes", exact: false), cards() else { return }
        let yes = button(text("rem_yes"))
        guard yes.waitForExistence(timeout: 15) else {
            lost("question", in: icon)
            return XCTFail("no question under the result")
        }
        bring(yes)
        shot("\(name)-1-question", after: 1.5)
        tree("\(name)-1-question", of: icon)
        let before = told()
        guard tap("rem_yes") else { return }
        let place = answered("\(name)-2", since: before, underAnExercise: true)
        guard !place.isEmpty else { return }
        XCTAssertTrue(said(place == "phone" ? "rem_yes_done" : "rem_no_done", since: before), "the answer in the question's place is another one")
        if !allows { XCTAssertEqual(place, "telegram", "iOS said no") }

        guard tap("done_back"), tap("level", words: "\(text("level")) 1", exact: false), tap("mode_cards", exact: false), cards() else { return }
        pause(3)
        XCTAssertFalse(thing(text("rem_q"), in: icon).exists, "asked a second time")
        shot("\(name)-3-next-exercise", after: 0)
        note("\(name): after the next exercise: \(looks())")
    }

    // ---- the walk

    func test1_TheFirstQuestionIsUnderAnExercise() throws {
        try XCTSkipUnless(old, "here iOS is asked in the settings first")
        theQuestion("bell-10-exercise")
    }

    func test2_TheChoiceInTheSettings() {
        guard fresh(), openSettings() else { return }
        shot("bell-20-settings", after: 1)
        tree("bell-20-settings", of: icon)
        var before = told()
        guard tap("rem_phone") else { return }
        let place = answered("bell-21-phone", since: before)
        guard !place.isEmpty else { return }
        if place == "telegram" {
            XCTAssertTrue(said("rem_no_done", since: before), "it went to Telegram without a word")
            // once more: iOS doesn't ask a second time, the app says the same sentence again
            before = told()
            tap("rem_phone")
            XCTAssertEqual(answered("bell-22-phone-again", since: before), "telegram")
            XCTAssertTrue(said("rem_no_done", since: before), "the second time it said nothing")
        } else {
            XCTAssertTrue(allows, "iOS said no, and still the phone is chosen")
            before = told()
            tap("telegram", words: "Telegram")
            XCTAssertEqual(answered("bell-23-telegram", since: before), "telegram")
        }
        before = told()
        tap("rem_off")
        XCTAssertEqual(answered("bell-24-off", since: before), "off")
        if place == "phone" {
            before = told()
            tap("rem_phone")
            XCTAssertEqual(answered("bell-25-phone", since: before), "phone")
        }
    }

    /// The choice is still there, nobody is asked, and the bot doesn't hear the same thing twice.
    func test3_ClosedAndOpenedAgain() {
        let chosen = choices(since: Told()).last?["place"] as? String ?? "telegram"
        let before = told()
        guard openTheApp() else { return }
        pause(17)   // at a start the app looks whether the phone still can, for 15 seconds at the longest
        let more = choices(since: before)
        XCTAssertTrue(more.isEmpty, "told the bot again at the start: \(more)")
        XCTAssertFalse(told().heard.dropFirst(before.heard.count).contains { $0.contains("permission asked") }, "iOS was asked at the start")
        guard openSettings() else { return }
        shot("bell-30-opened-again", after: 1)
        note("bell-30: \(chosen) was chosen; opened again: \(looks(since: before)); new choices: \(more.count)")
        XCTAssertTrue(looks(since: before).contains("\(chosen) chosen"), "another choice than before")
        for line in told().heard.dropFirst(before.heard.count) where line.contains("address") || line.contains("message") { note("bell-30: \(line)") }
    }

    func test4_TheQuestionUnderAnExercise() throws {
        try XCTSkipUnless(!old, "was the first one here")
        theQuestion("bell-40-exercise")
    }

    /// The whole page, for looking at.
    func test5_TheSettingsInLightAndDark() {
        guard openTheApp(), openSettings() else { return }
        for look in ["", "-dark"] {
            if look.isEmpty { light() } else { dark() }
            for _ in 0..<3 { icon.swipeDown() }
            for part in 1...3 {
                shot("bell-50-settings-\(part)\(look)", after: 1.5)
                icon.swipeUp(velocity: .slow)
            }
        }
        light()
    }
}
