import XCTest

/// «Paste the code» in the app behind the icon. iOS asks with its own little «Paste» first, and the page stands still until somebody answers.
/// Twice in eight walks the log-in got stuck there for good. What does a student see who is quick, slow, taps next to it or leaves the app
/// meanwhile, and does the page live afterwards?
///
/// Nothing in here asks the page while iOS does (Apple's tool would hang, five seconds each time): the finger goes to a place on the screen
/// (`paste` in Look.swift), pictures say whether the bubble is there, and the page tells the stand-in what the clipboard answered.
/// Runs only when asked for by name, after the walk that puts the icon there: small:ru@macos-15/HomeScreen1+Paste
final class Paste: Behind {

    private var place = CGRect.zero   // where «Paste the code» is
    private var heading = CGRect.zero   // and the heading over it: a finger there hits nothing
    private var dead = 0

    /// The code screen, with a word on the clipboard that is no code. The login runs out for it, so the app asks for the code again.
    private func codeScreen(_ name: String, _ copied: String = "hallo") -> Bool {
        fetch("\(Given.mock)/mock/out")
        hand("paste?\(copied)")
        guard openWatched(name), toTheCode(name) else { return false }
        let one = thing(text("ip_paste"), in: icon, .button)
        guard one.waitForExistence(timeout: 10) else {
            lost("\(name)-button", in: icon)
            XCTFail("no «\(text("ip_paste"))»")
            return false
        }
        pause(3)   // «the code is in Telegram» comes after a second, and the cursor goes into the boxes
        place = one.frame
        note("\(name): «\(text("ip_paste"))» is at \(place)")
        return true
    }

    /// Where the button is now: with the first try the keyboard closes, and everything moves down. Only while the page lives.
    private func find() {
        let one = thing(text("ip_paste"), in: icon, .button), over = thing(text("login_code_h"), in: icon)
        if one.exists { place = one.frame }
        if over.exists { heading = over.frame }
    }

    /// Does the page still hear a finger? Left of the button there is nothing that could happen.
    private func lives() -> Bool {
        let from = Date()
        finger(place.minX / 2, place.midY)
        return hear(["pointerdown", "touchstart"], since: from, 6) != nil
    }

    /// One try: what iOS did, what the clipboard answered and how long after the first tap, what the app says then, and whether the page
    /// lives. `meanwhile`: the bubble is there, and somebody does something else than tapping on it.
    @discardableResult
    private func attempt(_ name: String, after seconds: Double, pictures: Bool, meanwhile: (() -> Void)? = nil) -> Bool {
        find()
        mark(name)
        let from = Date()
        var how = ""
        if let meanwhile {
            let before = dots(in: bubble(over: place))
            finger(place.midX, place.midY)
            pause(seconds)
            how = differ(before, dots(in: bubble(over: place))) ? "iOS asked" : "iOS didn't ask"
            shot("\(name)-asks", after: 0)
            meanwhile()
        } else {
            how = paste(on: place, name, after: seconds, pictures: pictures)
        }
        let answer = hear(["clipboard: ", "clipboard refused"], since: from, 12)
        pause(0.5)
        let alive = lives()   // (a finger on the page is also a no, if iOS still asks)
        pause(0.5)
        let lines = heard(since: from)
        let asked = lines.contains(where: { (line: Line) -> Bool in line.text.contains("clipboard asked") })
        let still = lines.last(where: { (line: Line) -> Bool in line.text.contains("stood still") })
        let late = lines.first(where: { (line: Line) -> Bool in line.text.contains("clipboard: ") || line.text.contains("clipboard refused") })
        let says = now("log-in says")
        var told = "\(name): \(how). "
        if let answer {
            let took = String(format: "%.1f s", answer.at.timeIntervalSince(from))
            told += "The clipboard answered \(took) after the first tap: \(answer.text)"
        } else if let late {
            told += "The clipboard answered only when a finger came on the page: \(late.text)"
        } else {
            told += asked ? "THE CLIPBOARD NEVER ANSWERED" : "the page never asked for the clipboard"
        }
        let stood = still?.text ?? "never stood still", end = alive ? "lives" : "IS DEAD"
        note("\(told). The page: \(stood). The app says: \(says). The page \(end)")
        if pictures || answer == nil || !alive { shot("\(name)-after", after: 0) }
        if !alive {
            dead += 1
            XCTFail("\(name): the page doesn't hear a finger any more")
        }
        return alive
    }

    /// Several tries on the same page. A dead one is closed and opened again, as a student would, and the next try goes on there.
    private func several(_ times: Int, _ name: String, after seconds: Double) {
        guard codeScreen(name) else { return }
        for number in 1...times {
            if attempt("\(name)-\(number)", after: seconds, pictures: number == 1 || number == times || seconds > 9) { continue }
            guard openWatched("\(name)-again"), toTheCode("\(name)-again") else { break }
            pause(3)
        }
        note("\(name): \(dead) of \(times) dead")
    }

    /// Ten times as most people do it: two seconds to read, then «Paste».
    func test1_TwoSecondsLater() { several(10, "paste-1", after: 2) }

    /// As late as the walks until now, whose finger came after 45 seconds.
    func test2_FortyFiveSecondsLater() { several(3, "paste-2", after: 45) }

    /// A finger next to the bubble, on the heading: that is a no.
    func test3_NextToTheBubble() {
        guard codeScreen("paste-3") else { return }
        for number in 1...2 {
            attempt("paste-3-\(number)", after: 2, pictures: true) { self.finger(self.heading.midX, self.heading.midY) }
        }
    }

    /// The app is put away while iOS asks, and opened again by its icon: after three seconds, and then «Paste» on the bubble that is still
    /// there; after twenty, and then a finger next to it. And the way with the keyboard, on the same page.
    func test4_PutAwayWhileIOSAsks() {
        guard codeScreen("paste-4") else { return }
        for number in 1...2 {
            attempt("paste-4-\(number)", after: 2, pictures: true) {
                XCUIDevice.shared.press(.home)
                self.pause(number == 1 ? 3 : 20)
                _ = self.tapThePicture()
                self.pause(2.5)
                self.shot("paste-4-\(number)-back", after: 0)
                let asks = self.bubble(over: self.place)
                if number == 1 { self.finger(asks.midX, asks.midY) }
            }
        }
        typeTheCode("paste-4-typed")
    }

    /// The real code, two seconds later: it logs in.
    func test5_TheCode() {
        guard codeScreen("paste-5", "123456") else { return }
        let from = Date()
        mark("paste-5")
        let how = paste(on: place, "paste-5", after: 2)
        if let home = hear([" screen: home"], since: from, 15) {
            let took = String(format: "%.1f s", home.at.timeIntervalSince(from))
            note("paste-5: \(how). Home \(took) after the first tap")
            shot("paste-5-home", after: 1)
            return
        }
        note("paste-5: \(how). NOT IN")
        shot("paste-5-not-in", after: 0)
        XCTFail("the pasted code didn't lead home")
        guard openWatched("paste-5-again"), toTheCode("paste-5-again") else { return }
        typeTheCode("paste-5-again")
    }
}
