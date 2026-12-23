import Capacitor
import UIKit
import WebKit

/// The web app's yes/no questions (confirm) and notes (alert) with buttons in the phone's language: Capacitor's own say
/// «Cancel» and «Ok» in English. Everything else a web view asks for (the microphone, new windows) stays Capacitor's.
final class Dialogs: NSObject, WKUIDelegate {

    private let rest: WebViewDelegationHandler
    private weak var screen: UIViewController?

    init(rest: WebViewDelegationHandler, screen: UIViewController) {
        self.rest = rest
        self.screen = screen
    }

    override func responds(to selector: Selector!) -> Bool { super.responds(to: selector) || rest.responds(to: selector) }
    override func forwardingTarget(for selector: Selector!) -> Any? { rest.responds(to: selector) ? rest : super.forwardingTarget(for: selector) }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        ask(message, [UIAlertAction(title: NSLocalizedString("ok", comment: ""), style: .default) { _ in completionHandler() }], otherwise: completionHandler)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        ask(message, [
            UIAlertAction(title: NSLocalizedString("no", comment: ""), style: .cancel) { _ in completionHandler(false) },
            UIAlertAction(title: NSLocalizedString("yes", comment: ""), style: .default) { _ in completionHandler(true) },
        ], otherwise: { completionHandler(false) })
    }

    private func ask(_ message: String, _ actions: [UIAlertAction], otherwise: () -> Void) {
        guard var top = screen, top.view.window != nil else { return otherwise() }
        while let over = top.presentedViewController, !over.isBeingDismissed { top = over }
        if top is UIAlertController { return otherwise() }   // one question at a time
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        actions.forEach(alert.addAction)
        top.present(alert, animated: true)
    }
}
