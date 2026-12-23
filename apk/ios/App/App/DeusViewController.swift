import Capacitor
import UIKit
import WebKit

/// The app's one screen: the web app in Capacitor's web view. Around it: the app's own plugin, the launch picture until
/// the page is there, the page's colour behind it, the phone's text size, and the guard over a protected test.
class DeusViewController: CAPBridgeViewController {

    private(set) var screenGuard: ScreenGuard?
    private let plugin = DeusScreenPlugin()
    private var dialogs: Dialogs?
    private var launch: LaunchCover?
    private var loading: NSKeyValueObservation?

    override func capacitorDidLoad() {
        guard let webView else { return }
        plugin.screen = self
        bridge?.registerPluginInstance(plugin)
        screenGuard = ScreenGuard(page: webView)
        if let bridge = bridge as? CapacitorBridge {
            let dialogs = Dialogs(rest: bridge.webViewDelegationHandler, screen: self)
            webView.uiDelegate = dialogs
            self.dialogs = dialogs   // a web view doesn't keep its delegate
        }
        webView.allowsLinkPreview = false
        paint(Backdrop.saved)
        inject(Self.vibrate, named: "vibrate")
        followTextSize()
        NotificationCenter.default.addObserver(self, selector: #selector(textSizeChanged), name: UIContentSizeCategory.didChangeNotification, object: nil)
        if #available(iOS 17.0, *) {
            registerForTraitChanges([UITraitSceneCaptureState.self]) { (screen: DeusViewController, _) in screen.screenGuard?.refresh() }
        }
        // the status bar before the page speaks up; a turn later, because Capacitor sets its own first
        DispatchQueue.main.async { [self] in setStatusBarStyle(Backdrop.isDark(Backdrop.saved, in: traitCollection) ? .lightContent : .darkContent) }
    }

    // ---- the start

    /// The address in capacitor.config.json comes in two parts (`url` and `appStartPath`), as Android wants it. On an iPhone
    /// Capacitor looks for the second part among the app's own files as well, and ends the app when it isn't there. So: one address.
    override func instanceDescriptor() -> InstanceDescriptor {
        let descriptor = super.instanceDescriptor()
        if let server = descriptor.serverURL, let path = descriptor.appStartPath, let page = URL(string: path, relativeTo: URL(string: server)) {
            descriptor.serverURL = page.absoluteString
            descriptor.appStartPath = nil
        }
        return descriptor
    }

    override func viewDidLoad() {
        super.viewDidLoad()   // starts loading the page
        let launch = LaunchCover(color: Backdrop.saved)
        launch.cover(view)
        self.launch = launch
        // The page says so itself (`ready`, or setBackground a moment before). The offline page and a page that never gets that
        // far: when loading ends.
        loading = webView?.observe(\.isLoading, options: [.new]) { [weak self] webView, _ in
            if !webView.isLoading { self?.pageIsThere() }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 15) { [weak self] in self?.pageIsThere() }
    }

    /// Takes the launch picture away, a moment later so that the page has been drawn under it.
    func pageIsThere() {
        guard let launch else { return }
        self.launch = nil
        loading = nil
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.12) { launch.fade() }
    }

    /// Light or dark chosen in the app counts for everything around the page too (the keyboard, questions, the share sheet);
    /// without a choice all of it follows the phone.
    func dress(fixed: Bool) {
        let wanted: UIUserInterfaceStyle = !fixed ? .unspecified : Backdrop.isDark(Backdrop.saved, in: traitCollection) ? .dark : .light
        if let window = view.window, window.overrideUserInterfaceStyle != wanted { window.overrideUserInterfaceStyle = wanted }
    }

    func paint(_ color: UIColor) {
        view.window?.backgroundColor = color
        webView?.backgroundColor = color
        webView?.scrollView.backgroundColor = color
        webView?.underPageBackgroundColor = color
    }

    // ---- small scripts the page finds when it starts

    private func inject(_ source: String, named name: String) {
        guard let controller = webView?.configuration.userContentController else { return }
        let mark = "/* DEUS \(name) */ "
        let others = controller.userScripts.filter { !$0.source.hasPrefix(mark) }
        if others.count < controller.userScripts.count {   // a newer version of the same script
            controller.removeAllUserScripts()
            others.forEach(controller.addUserScript)
        }
        controller.addUserScript(WKUserScript(source: mark + source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    /// app/platform.js ticks with navigator.vibrate in the Android app. An iPhone has no such thing: here it is, and the
    /// lengths platform.js uses (tap 8, warning 15, success three, error five parts) become the iPhone's own haptics.
    private static let vibrate = """
    if (!navigator.vibrate) navigator.vibrate = (pattern) => {
      const parts = [].concat(pattern);
      const kind = parts.length > 3 ? "error" : parts.length > 1 ? "success" : parts[0] > 10 ? "warning" : "tap";
      try { window.Capacitor.Plugins.DeusScreen.haptic({ kind }).catch(() => {}); } catch (e) { return false; }
      return true;
    };
    """

    // ---- the phone's text size (Settings, Display, Text Size), like on Android from 100 to 130 %: every screen is checked
    //      at that size, above it long words start to break.

    private var textPercent: Int {
        let points = UIFont.preferredFont(forTextStyle: .body, compatibleWith: UITraitCollection(preferredContentSizeCategory: UIApplication.shared.preferredContentSizeCategory)).pointSize
        return min(130, max(100, Int((points / 17 * 100).rounded())))
    }

    private var textSizeScript: String { "document.documentElement.style.webkitTextSizeAdjust = '\(textPercent)%';" }

    private func followTextSize() { inject(textSizeScript, named: "text size") }

    @objc private func textSizeChanged() {
        followTextSize()   // for the next page
        webView?.evaluateJavaScript("\(textSizeScript) window.dispatchEvent(new Event('deusfont'));", completionHandler: nil)
    }
}
