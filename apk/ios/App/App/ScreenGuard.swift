import UIKit

/// The tasks without screenshots (NO_SHOT in app/app.js): `DeusScreen.secure({ on })`. Android has a switch for this
/// (FLAG_SECURE), iOS has none. What it does here, from sure to unsure:
///  - Screen recording, AirPlay and a mirrored screen: iOS says while it happens, and the test is covered for that long.
///  - The list of open apps: iOS keeps a picture of the app there; the test is covered before that picture is taken.
///  - A screenshot: iOS tells an app only afterwards, there is no way to forbid it. But what lies in the drawing layer of a
///    password field is left out of screenshots (and recordings), and that is where the page goes while a test is open.
///    This is a side effect, not a promise of Apple's: a new iOS can end it. Then the page simply stays where it was.
///  A second phone with a camera stops none of this.
final class ScreenGuard {

    private weak var page: UIView?
    private var on = false
    private var cover: LaunchCover?
    private var field: UITextField?
    private weak var home: CALayer?
    private var watching: [NSObjectProtocol] = []

    init(page: UIView) { self.page = page }

    func set(_ wanted: Bool) {
        guard wanted != on else { return }
        on = wanted
        if on { watch() } else { watching.forEach(NotificationCenter.default.removeObserver); watching = [] }
        leaveOutOfScreenshots(on)
        refresh()
    }

    /// Called by the screen when iOS changes its mind about being recorded (traits, iOS 17 and later).
    func refresh() {
        if on && isRecorded { show(NSLocalizedString("recorded", comment: "")) } else { hide() }
    }

    private var isRecorded: Bool {
        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("-deus-recorded") { return true }   // a simulator can't record itself
        #endif
        guard let page else { return false }
        if #available(iOS 17.0, *) { return page.traitCollection.sceneCaptureState == .active }
        return page.window?.screen.isCaptured ?? false
    }

    private func watch() {
        let center = NotificationCenter.default
        watching = [
            center.addObserver(forName: UIScreen.capturedDidChangeNotification, object: nil, queue: .main) { [weak self] _ in self?.refresh() },
            center.addObserver(forName: UIScene.willDeactivateNotification, object: nil, queue: .main) { [weak self] _ in self?.show(nil) },
            center.addObserver(forName: UIScene.didActivateNotification, object: nil, queue: .main) { [weak self] _ in self?.refresh() },
        ]
    }

    private func show(_ words: String?) {
        guard let window = page?.window else { return }
        hide()
        let shade = LaunchCover(color: Backdrop.saved, words: words)
        shade.cover(window)
        cover = shade
    }

    private func hide() { cover?.removeFromSuperview(); cover = nil }

    private func leaveOutOfScreenshots(_ on: Bool) {
        guard let page else { return }
        if on {
            guard field == nil, let outside = page.layer.superlayer else { return }
            let password = UITextField()
            password.isSecureTextEntry = true
            password.isUserInteractionEnabled = false
            guard let hidden = password.layer.sublayers?.first else { return }   // another iOS, another build of the field: leave the page alone
            password.layer.frame = outside.bounds
            hidden.frame = password.layer.bounds
            outside.addSublayer(password.layer)
            hidden.addSublayer(page.layer)
            field = password
            home = outside
        } else if let password = field {
            home?.addSublayer(page.layer)
            password.layer.removeFromSuperlayer()
            field = nil
        }
    }
}
