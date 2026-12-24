import XCTest

/// An iPhone that comes back. The app stays open, for a minute the phone shows its Home Screen, then the app is in front again:
/// does its next question to the bot arrive, and how soon? Other developers report Home Screen apps whose questions hang after
/// a while in the background, as soon as a service worker stands in between. So ten times with the worker (ComeBack) and
/// ten times without the offline part (ComeBackPlain: app/offline-switch.js is on).
///
/// Nobody taps through an exercise here: the stand-in's page finishes one by itself whenever it is looked at again, at once
/// and once more five seconds later (tools/mock, work=on), and the stand-in writes down after how many milliseconds it had it.
/// Runs only when asked for by name, after the walk that puts the icon there and logs in:
///     iphones: small:ru@macos-15/HomeScreen1+ComeBack+ComeBackPlain
class Coming: Look {

    private let icon = XCUIApplication(bundleIdentifier: "com.apple.webapp")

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

    /// What the stand-in has written down so far, line by line.
    private func work(_ order: String = "") -> [String] {
        guard let url = URL(string: "\(Given.mock)/mock/work\(order)") else { return [] }
        let done = XCTestExpectation(description: "work")
        var text = ""
        let task = URLSession.shared.dataTask(with: url) { data, _, _ in
            text = data.flatMap { String(data: $0, encoding: .utf8) } ?? ""
            done.fulfill()
        }
        task.resume()
        _ = XCTWaiter().wait(for: [done], timeout: 15)
        return text.split(separator: "\n").map(String.init)
    }

    /// The app with the page that finishes exercises, with the worker or without. Another page, and the switch, come with the
    /// next start or the one after it, so it is closed and opened until its first exercise says what it runs with.
    private func ready(worker: Bool) -> Bool {
        mock("work=on&offline=\(worker ? "on" : "off")")
        let wanted = worker ? "(worker yes, offline part yes)" : "(worker no, offline part no)"
        for attempt in 1...6 {
            icon.terminate()
            XCUIDevice.shared.press(.home)
            pause(1.5)
            _ = work("?clear=1")
            guard tapTheIcon() else { return false }
            let end = Date().addingTimeInterval(20)
            var said: [String] = []
            repeat { pause(1); said = work() } while said.isEmpty && Date() < end
            note("start \(attempt): \(said.first ?? "no exercise yet")")
            if said.contains(where: { $0.contains(wanted) }) { return true }
            pause(8)   // the worker is put in place three seconds after the first screen, then it fetches the app's files
        }
        lost("coming-back", in: icon)
        XCTFail("the app didn't start \(worker ? "with" : "without") the worker")
        return false
    }

    func comeBack(_ times: Int, worker: Bool, _ name: String) {
        guard ready(worker: worker) else { return }
        _ = work("?clear=1")
        for round in 1...times {
            XCUIDevice.shared.press(.home)
            pause(60)
            guard tapTheIcon() else { return }
            pause(8)   // the second exercise comes after five seconds
            if round == times { shot("\(name)-\(round)", after: 0) }
        }
        pause(16)   // a question that hangs is given up after 15 seconds and asked again
        let said = work()
        for line in said { note("\(name): \(line)") }
        XCTAssertGreaterThanOrEqual(Set(said.filter { $0.hasPrefix("round") && !$0.hasSuffix("again") }).count, times * 2, "not every exercise has arrived")
        shot("\(name)-end", after: 0)
    }
}

final class ComeBack: Coming {
    func test1_FiveTimesWithTheWorker() { comeBack(5, worker: true, "back-worker-a") }
    func test2_FiveTimesMore() { comeBack(5, worker: true, "back-worker-b") }
}

final class ComeBackPlain: Coming {
    func test1_FiveTimesWithoutTheWorker() { comeBack(5, worker: false, "back-plain-a") }
    func test2_FiveTimesMore() { comeBack(5, worker: false, "back-plain-b") }
}
