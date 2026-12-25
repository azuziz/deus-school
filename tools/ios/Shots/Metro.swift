import XCTest

/// Down into the metro. The app without internet in Safari's own engine (app/sw.js, app/offline.js): does it open, does an exercise done
/// there wait on the phone, and does the bot get it exactly once when there is internet again?
///
/// The stand-in plays the line: answer=down&for=all breaks every connection, for the pages too. The iPhone itself still believes that it has
/// internet, as in a tunnel with one bar and no data, so the app has to notice by itself.
/// Runs only when asked for by name, after the walk that puts the icon there and logs in: old:ru@macos-15/HomeScreen1+Metro
final class Metro: Behind {

    override func tearDown() {
        mock(up + "&offline=on")
        super.tearDown()
    }

    /// A phone on which nothing of the app lies yet, as at the first log-in: the app's own off switch clears it, and is on again.
    private func emptyPhone(_ name: String) -> Bool {
        mock("offline=off")
        for _ in 1...3 {
            let from = Date()
            openApp(name, within: 15)
            guard hear(["on the phone: 0 files, answers: none"], since: from, 12) != nil else { continue }
            mock("offline=on")
            openApp(name, within: 15)   // this start still remembers the switch, and learns that it is on again
            pause(3)
            return true
        }
        mock("offline=on")
        XCTFail("\(name): the off switch didn't clear the phone: \(now("on the phone"))")
        return false
    }

    // ---- 1. how soon is the phone ready?

    func test1_HowSoonIsThePhoneReady() {
        guard makeSureWeAreIn("metro-10"), emptyPhone("metro-10-empty") else { return }
        mark("metro-10: the first start on an empty phone")
        guard let start = openApp("metro-10-first") else { return XCTFail("the app didn't open") }
        let there = start.tapped.addingTimeInterval(Double(start.total) / 1000)
        pause(22)
        for line in heard(since: start.tapped) where line.text.contains(" on the phone: ") || line.text.contains(" worker: ") {
            note("metro-10, \(seconds(there, line.at)) after the first screen: \(line.text)")
        }
        guard toTheFirstScreen(), tap("tab_school"), tap("settings", exact: false) else { return }
        let have = thing(text("off_have"), in: icon)
        guard have.waitForExistence(timeout: 10) else { lost("metro-11-settings", in: icon); return XCTFail("the settings don't say what is on the phone") }
        bring(have)
        shot("metro-11-settings", after: 1)
        note("metro-11: the settings say: \(have.label)")
    }

    /// Closed five, eight and twelve seconds after the very first home screen, and down into the metro. (Everything is there after about eight.)
    func test2_TheImpatientOne() {
        for limit in [5, 8, 12] {
            let name = "metro-20-\(limit)s"
            guard emptyPhone("\(name)-empty"), let start = openApp("\(name)-first") else { return }
            let there = start.tapped.addingTimeInterval(Double(start.total) / 1000)
            pause(Double(limit) - Date().timeIntervalSince(there))
            let had = now("on the phone")
            mock(down)
            let closing = Date(), again = openApp("\(name)-again", within: 12)
            shot("\(name)-again", after: 0.5)
            let end = again == nil ? "NO SCREEN OF OURS" : "the app opens"
            note("\(name): closed \(seconds(there, closing)) after the first screen, the phone had: \(had). Without internet: \(end)")
            mock(up)
            if openApp("\(name)-internet") == nil { XCTFail("with internet again the app doesn't open") }
            pause(1.5)
            note("\(name): with internet again: worker: \(now("worker")), on the phone: \(now("on the phone"))")
        }
    }

    // ---- 2 to 4. the metro

    func test3_TheMetro() {
        guard makeSureWeAreIn("metro-30") else { return }
        everythingIsThere("metro-30")
        let from = Date()

        // 2. no internet: home comes from the phone
        mark("metro-31: no internet from here on")
        mock(down)
        guard let start = openApp("metro-31-metro") else { return XCTFail("without internet the app doesn't open") }
        let word = text("off_pill")
        if let pill = hear(["offline mark: \(word)"], since: start.tapped, 15) {
            note("metro-31: «\(word)» \(seconds(start.tapped, pill.at)) after the tap on the icon")
        } else { XCTFail("nobody says that there is no internet") }
        guard toTheFirstScreen() else { return }
        shot("metro-31-home", after: 0.6)
        tree("metro-31-home", of: icon)
        if tap("sprechen", words: "DEUS Sprechen", exact: false) {   // needs internet: dimmed, and a tap says so
            shot("metro-32-needs-internet", after: 2.5)
            note("metro-32: what needs internet says: \(now("screen"))")
        }

        // 3. an exercise, and the app is closed as fast as the walk can
        guard let last = exercise(mistakes: true) else { return }
        close()
        note("metro-33: closed \(seconds(last, Date())) after the last card. Under the exercise: \(now("result")). The page: waits here: \(now("waits here"))")
        let kept = String(text("off_kept").prefix(20))
        XCTAssertTrue(now("result").contains(kept), "under the exercise: \(now("result"))")
        let first = waited(since: from)
        XCTAssertEqual(first.count, 1, "one exercise, and \(first.count) wait")
        guard openApp("metro-34-again") != nil else { return XCTFail("without internet the app doesn't open again") }
        guard toTheFirstScreen() else { return }
        pause(1)
        note("metro-34: opened again: waits here: \(now("waits here")). Under the goal: \(now("line under the goal"))")
        XCTAssertTrue(first.allSatisfy { now("waits here").contains($0) }, "the exercise is gone from the phone")
        shot("metro-34-still-waits", after: 0.3)

        // 4. up again, with the app open
        let back = Date()
        mark("metro-35: internet again, the app is open")
        mock(up)
        if let took = arrived(first, from: back, within: 60) {
            pause(1.5)
            note("metro-35: internet again with the app open: the bot had it after \(String(format: "%.1f s", took)). Days in a row: \(now("days in a row"))")
        } else { XCTFail("the exercise didn't go out by itself within a minute") }
        shot("metro-35-arrived", after: 0)

        // ... and the other way: closed while it waits, internet, opened
        mark("metro-36: no internet once more")
        mock(down)
        let second = Date()
        guard openApp("metro-36-metro") != nil, exercise(mistakes: false) != nil else { return XCTFail("no second exercise") }
        shot("metro-36-result", after: 0.5)
        note("metro-36: under the exercise: \(now("result"))")
        close()
        let more = waited(since: second)
        XCTAssertFalse(more.isEmpty, "the second exercise doesn't wait")
        pause(2)
        mock(up)
        let again = Date(), opened = openApp("metro-37-internet"), tapped = opened?.tapped ?? again
        if let took = arrived(more, from: tapped, within: 45) {
            note("metro-37: opened with internet: the bot had it \(String(format: "%.1f s", took)) after the tap on the icon")
        } else { XCTFail("the second exercise didn't arrive") }
        pause(2)

        // every exercise once, and none again at the next two starts
        for number in 1...2 { openApp("metro-38-start-\(number)"); pause(5) }
        toTheFirstScreen()
        let all = waited(since: from), got = taken(since: from).map { $0.id }
        for id in all {
            let times = got.filter { $0 == id }.count
            XCTAssertEqual(times, 1, "\(id) has arrived \(times) times")
        }
        XCTAssertEqual(Set(got), all, "other exercises than those that waited")
        let people = mockLog()["people"] as? [[String: Any]] ?? [], days = people.compactMap { $0["streak"] as? Int }.max() ?? -1
        note("metro-38: \(all.count) exercises waited, \(got.count) arrived. Days in a row on the screen: \(now("days in a row")), with the bot: \(days)")
        XCTAssertTrue(now("days in a row").hasSuffix(" \(days)"), "the days in a row aren't the bot's")
        shot("metro-38-home", after: 0.3)
    }

    // ---- 5 and 6. a line that dies in the middle, and one that hangs

    func test4_TheLineDiesInTheMiddle() {
        guard makeSureWeAreIn("metro-40") else { return }
        everythingIsThere("metro-40")
        let from = Date()
        let dies = {
            self.mark("metro-40: the line dies after the first card")
            self.mock(self.down)
        }
        guard let last = exercise(mistakes: false, afterTheFirst: dies) else { return }
        let said = hear([" result: "], since: last, 14)
        shot("metro-40-result", after: 0.4)
        if let said {
            note("metro-40: under the exercise \(seconds(last, said.at)) after the last card: \(now("result"))")
        } else { XCTFail("nothing under the exercise") }
        close()
        let ids = waited(since: from)
        XCTAssertEqual(ids.count, 1, "one exercise, and \(ids.count) wait")
        comesOnce(ids, "metro-41", since: from)
    }

    func test5_ALineThatHangs() {
        guard makeSureWeAreIn("metro-50") else { return }
        everythingIsThere("metro-50")
        let from = Date()
        mark("metro-50: the line hangs from here on")
        mock("answer=silent&for=all")
        guard let start = openApp("metro-50-hangs") else { return XCTFail("on a line that hangs the app doesn't open") }
        shot("metro-50-hangs", after: 0.5)
        XCTAssertLessThan(start.own, 5000, "the page took longer than five seconds")   // (iOS itself needs three to ten here to open the program)
        guard let last = exercise(mistakes: false) else { return }
        if let done = hear([" screen: a result"], since: last, 3) { note("metro-51: the exercise's end \(seconds(last, done.at)) after the last card") }
        shot("metro-51-end", after: 0)
        if let said = hear([" result: "], since: last, 14) {
            note("metro-51: under it \(seconds(last, said.at)) after the last card: \(now("result"))")
        } else { XCTFail("nothing under the exercise") }
        shot("metro-51-result", after: 0.4)
        let ids = waited(since: from), back = Date()
        XCTAssertEqual(ids.count, 1, "one exercise, and \(ids.count) wait")
        mock(up)
        if let took = arrived(ids, from: from, within: 60) {
            note("metro-52: the line is back, the app open: the bot had it after \(String(format: "%.1f s", took - back.timeIntervalSince(from)))")
        } else { XCTFail("the exercise didn't go out by itself within a minute") }
        openApp("metro-53-again")
        pause(4)
        once(ids, "metro-53", since: from)
    }

    // ---- 7. the whole level on the phone

    func test6_DownloadMyLevel() {
        guard makeSureWeAreIn("metro-60") else { return }
        everythingIsThere("metro-60")
        guard toTheFirstScreen(), tap("tab_school"), tap("settings", exact: false) else { return }
        guard !now("on the phone").contains("|a2_1|1|") else { return note("metro-60: lesson 1 is on the phone already") }
        guard tap("off_dl", exact: false) else { return }
        let from = Date()
        while !now("on the phone").contains("a2_1|1|") && Date().timeIntervalSince(from) < 60 { pause(0.5) }
        shot("metro-60-downloaded", after: 1)
        let have = thing(text("off_have"), in: icon)
        note("metro-60: \(seconds(from, Date())) after the tap the settings say: \(have.exists ? have.label : "nothing")")
        mock(down)
        guard openApp("metro-61-metro") != nil, toTheFirstScreen(), tap("wk", words: "Wortkiste", exact: false) else { return }
        pause(1)
        let level = button("A2.1", exact: false), lesson = button("Lektion 1", exact: false)
        for _ in 0..<20 where !(level.exists || lesson.exists) { pause(0.5) }
        if !lesson.exists { press(level) }
        guard tap("wk", words: "Lektion 1", exact: false), tap("wk_s_cards", exact: false) else { return }
        pause(1.5)
        shot("metro-61-lesson-1", after: 0)
        note("metro-61: without internet lesson 1 says: \(now("screen"))")
        XCTAssertTrue(button(text("show")).exists, "no card of lesson 1")
    }
}
