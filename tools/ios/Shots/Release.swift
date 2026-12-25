import XCTest

/// A new version of the app reaches the iPhone (release=2 of the stand-in: the same files under other ?v= numbers), with an exercise of the
/// version before still waiting on the phone. And the off switch of the part without internet (app/offline-switch.js), there and back.
/// Runs only when asked for by name, after the walk that puts the icon there: large:en@macos-26/HomeScreen1+Release
final class Release: Behind {

    override func tearDown() {
        mock(up + "&offline=on&release=1")
        super.tearDown()
    }

    func test1_ANewVersion() {
        guard makeSureWeAreIn("release-10") else { return }
        everythingIsThere("release-10")
        let from = Date(), old = now("runs")
        guard let ids = somethingWaits("release-10") else { return }

        mark("release-11: version 2 is out")
        mock(up + "&release=2")
        var runs: [String] = [], tapped = from
        for number in 1...2 {
            let start = openApp("release-11-start-\(number)")
            if number == 1, let start { tapped = start.tapped }
            pause(1)
            runs.append(now("runs"))
            if number == 1 {
                if let took = arrived(ids, from: tapped, within: 45) {
                    note("release-11: the exercise of the old version arrived \(String(format: "%.1f s", took)) after the tap on the icon")
                } else { XCTFail("the exercise of the old version didn't arrive") }
            }
            pause(4)
        }
        note("release-11: before: \(old), start 1: \(runs[0]), start 2: \(runs[1])")
        XCTAssertFalse(old.hasSuffix(".r2"), "version 2 was there before it was out")
        XCTAssertTrue(runs[1].hasSuffix(".r2"), "the second start doesn't run version 2")
        shot("release-11-second-start", after: 0)

        mark("release-12: no internet right after that")
        mock(down)
        guard openApp("release-12-metro") != nil else { return XCTFail("version 2 doesn't open without internet") }
        pause(1)
        note("release-12: without internet: \(now("runs")), on the phone: \(now("on the phone"))")
        XCTAssertTrue(now("runs").hasSuffix(".r2"), "without internet another version runs")
        shot("release-12-metro", after: 0.5)
        mock(up)
        openApp("release-13-internet")
        pause(4)
        once(ids, "release-13", since: from)
    }

    func test2_TheOffSwitch() {
        guard makeSureWeAreIn("release-20") else { return }
        everythingIsThere("release-20")
        let from = Date()
        guard let ids = somethingWaits("release-20") else { return }

        mark("release-21: the off switch")
        mock(up + "&offline=off")
        for number in 1...2 {
            guard let start = openApp("release-21-off-\(number)") else { XCTFail("with the off switch the app doesn't open"); continue }
            pause(5)
            note("release-21: start \(number) with the off switch: \(start.screen), worker: \(now("worker")), on the phone: \(now("on the phone"))")
        }
        // (iOS doesn't write down that the worker has left when the app is thrown out: it is there again at every start, empty, and leaves again)
        XCTAssertTrue(now("on the phone").hasPrefix("0 files, answers: none"), "still on the phone: \(now("on the phone"))")
        once(ids, "release-21", since: from)
        guard exercise(mistakes: false) != nil else { return XCTFail("no exercise with the off switch") }
        shot("release-22-exercise", after: 1.5)
        note("release-22: an exercise with the off switch on: \(now("result"))")

        mark("release-23: on again")
        mock(up + "&offline=on")
        for number in 1...3 {
            openApp("release-23-on-\(number)")
            pause(6)
            note("release-23: start \(number), on again: worker: \(now("worker")), on the phone: \(now("on the phone"))")
            if now("worker") == "yes" && now("on the phone").contains("start") { break }
        }
        XCTAssertEqual(now("worker"), "yes", "the worker doesn't come back")
        everythingIsThere("release-23")
        mock(down)
        XCTAssertNotNil(openApp("release-24-metro"), "without internet the app doesn't open any more")
    }
}

/// The phone is switched off and on between these two (tools/ios/run.sh does it): an exercise that waits has to be there afterwards.
/// Only by name: old:ru@macos-15/HomeScreen1+Restart
final class Restart: Behind {

    func test1_AnExerciseWaits() {
        guard makeSureWeAreIn("restart-10") else { return }
        everythingIsThere("restart-10")
        guard let ids = somethingWaits("restart-10") else { return }
        note("restart-10: waits on the phone: \(ids.joined(separator: ", "))")
        openApp("restart-10-again")   // still without internet: the last the phone has seen of it
        close()
    }

    func test2_ItIsStillThere() {
        mock(down)
        let from = Date()
        guard openWatched("restart-20-metro") else { return }
        pause(1)
        let ids = waited(since: from)
        note("restart-20: after the restart, without internet: \(now("screen")); waits here: \(now("waits here"))")
        XCTAssertEqual(ids.count, 1, "after the restart \(ids.count) wait")
        toTheFirstScreen()
        shot("restart-20-home", after: 0.5)
        guard !ids.isEmpty else { return }
        comesOnce(ids, "restart-21", since: from)
    }
}
