import XCTest

/// Now and then iOS puts a letter on the Home Screen and not our icon. Whose fault is it? Only on request («large:en@macos-26/Icon»), one
/// page per test: first the real, public preview, the way a student's phone sees a page of ours, then small pages of the stand-in that
/// differ in one line of their head (tools/mock/README.md). Taps go to Safari's own buttons only, none to a page.
final class Icon: Look {

    override func setUp() { continueAfterFailure = true }   // nothing for the stand-in or the Mac's hand: test1 does without both

    /// While this runs the Mac doesn't answer as deus-school.com, and the phone doesn't know our certificate (run.sh).
    func test1_TheRealPreview() {
        let ours = add("https://deus-school.com/app-next/", "icon-1-real") { !self.arrive(in: self.safari, 60).isEmpty }
        XCTAssertTrue(ours, "the real page gets a letter and not its icon")
    }

    func test2_Alone() { trial("alone", "icon-2-alone") }
    func test3_Svg() { trial("svg", "icon-3-svg") }
    func test4_Manifest() { trial("manifest", "icon-4-manifest") }
    func test5_Rgb() { trial("rgb", "icon-5-rgb") }
    func test6_WithoutCertificate() { trial("plain", "icon-6-http", on: "http://localhost:8793") }

    /// The app itself, but from the stand-in: the page of the big walk (HomeScreen) on the short way of this one.
    func test7_TheAppFromTheStandIn() {
        add(Given.app, "icon-7-app") { !self.arrive(in: self.safari, 60).isEmpty }
    }

    private func trial(_ kind: String, _ name: String, on address: String = Given.mock) {
        add("\(address)/app/icon-\(kind)/", name) {
            self.thing("Icon page: \(kind)", in: self.safari).waitForExistence(timeout: 40)
        }
    }

    /// From the page in Safari onto the Home Screen. Is the icon there ours?
    @discardableResult
    private func add(_ address: String, _ name: String, _ isThere: () -> Bool) -> Bool {
        safari.launch()
        open(address)
        if !isThere() { lost(name, in: safari); note("\(name): the page did not open") }
        pause(4)
        closeSafarisTip()
        shot("\(name)-01-page", after: 1)
        guard openShareSheet(name) else { return false }
        guard let entry = addEntry(name) else { lost("\(name)-entry", in: safari); XCTFail("no «Add to Home Screen»"); return false }
        press(entry)
        let opened = Date(), field = safari.tables.textFields.firstMatch
        let filled = field.waitForExistence(timeout: 60)
        let label = filled ? field.value as? String ?? "" : ""
        note("\(name): the dialog is \(filled ? "filled in" : "still empty") after \(Int(Date().timeIntervalSince(opened))) s, name: «\(label)»")
        shot("\(name)-05-dialog-after-05", after: 5)
        let early = iconInDialog
        shot("\(name)-06-dialog-after-30", after: 25)
        note("\(name): our icon in the dialog: after 5 s \(early), after 30 s \(iconInDialog)")
        guard confirmAdding() else { return false }
        pause(3)
        XCUIDevice.shared.press(.home)
        pause(1.5)
        let icon = springboard.icons.matching(NSPredicate(format: "label == %@", label)).firstMatch
        for _ in 0..<3 where !(icon.exists && icon.isHittable) { springboard.swipeLeft(); pause(0.8) }   // the first page is full of iOS's own
        shot("\(name)-07-home", after: 1)
        let ours = icon.exists && red(in: icon.frame) > 0.01
        note("\(name): our icon on the Home Screen: \(ours)\(icon.exists ? "" : " (nothing called «\(label)» there)")")
        return ours
    }
}
