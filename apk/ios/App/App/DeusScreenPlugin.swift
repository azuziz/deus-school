import Capacitor
import Photos
import UIKit
import WebKit

/// The app's own native part, for app/platform.js and app/native.js. The same name and methods as on Android
/// (DeusScreenPlugin.java); the page can't tell the two apart and doesn't have to:
///  - secure: tasks without screenshots, as far as iOS goes (ScreenGuard).
///  - setBackground: the web app's background colour; `fixed` when light or dark was chosen in the app (Backdrop).
///  - saveImage: a picture (the DEUS Sprechen certificate) into the photos; without the permission the share sheet.
///  - haptic: a light tick for a tap, iPhone's own patterns for success, warning, error. Android uses navigator.vibrate,
///    which no iPhone has; DeusViewController gives the page one that ends up here.
///  - ready: the page has drawn something, the launch picture can go.
///  - awake: the screen stays on while a talk is being recorded.
///  - settings: this app's page in the phone's settings (a microphone that was refused).
///  - keep, kept: finished exercises that still wait for the internet, written to the phone at once (Keepsake).
///  - toBackground: Android's back button. An iPhone app can't leave by itself: does nothing.
///  - links: what isn't the app itself opens in Telegram or in Safari (shouldOverrideLoad).
@objc(DeusScreenPlugin)
public class DeusScreenPlugin: CAPInstancePlugin, CAPBridgedPlugin {

    public let identifier = "DeusScreenPlugin"
    public let jsName = "DeusScreen"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "secure", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setBackground", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveImage", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "haptic", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "ready", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "awake", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "settings", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "keep", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "kept", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "toBackground", returnType: CAPPluginReturnPromise),
    ]

    weak var screen: DeusViewController?
    private lazy var tick = UISelectionFeedbackGenerator()
    private lazy var result = UINotificationFeedbackGenerator()

    // ---- the screen

    @objc func secure(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        DispatchQueue.main.async {
            self.screen?.screenGuard?.set(on)
            call.resolve()
        }
    }

    @objc func setBackground(_ call: CAPPluginCall) {
        let fixed = call.getBool("fixed") ?? false
        guard let color = Backdrop.keep(call.getString("color") ?? "", fixed: fixed) else { return call.reject("bad colour") }
        DispatchQueue.main.async {
            self.screen?.paint(color)
            self.screen?.dress(fixed: fixed)
            // the web app sets its theme as the first thing it does; `ready` comes a little later, from a web app that knows it
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) { self.screen?.pageIsThere() }
            call.resolve()
        }
    }

    @objc func ready(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.screen?.pageIsThere()
            call.resolve()
        }
    }

    @objc func awake(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = on
            call.resolve()
        }
    }

    @objc func toBackground(_ call: CAPPluginCall) { call.resolve() }

    // ---- the phone

    @objc func haptic(_ call: CAPPluginCall) {
        let kind = call.getString("kind") ?? "tap"
        DispatchQueue.main.async {
            switch kind {
            case "success": self.result.notificationOccurred(.success)
            case "warning": self.result.notificationOccurred(.warning)
            case "error": self.result.notificationOccurred(.error)
            default: self.tick.selectionChanged()
            }
            call.resolve()
        }
    }

    @objc func settings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let page = URL(string: UIApplication.openSettingsURLString) else { return call.reject("no settings") }
            UIApplication.shared.open(page) { opened in if opened { call.resolve() } else { call.reject("no settings") } }
        }
    }

    @objc func keep(_ call: CAPPluginCall) {
        guard let key = call.getString("key") else { return call.reject("no key") }
        if Keepsake.keep(call.getString("value"), for: key) { call.resolve() } else { call.reject("not written") }
    }

    @objc func kept(_ call: CAPPluginCall) {
        call.resolve(["value": Keepsake.kept(call.getString("key") ?? "")])
    }

    // ---- links

    /// Only the app's own page stays in here (the address it starts with), and the page for «no internet». Everything else opens
    /// outside: Telegram's links in the Telegram app, the rest in Safari - also the other pages of deus-school.com (courses,
    /// results), because inside the app they would have no way back. Nil leaves it to Capacitor.
    override public func shouldOverrideLoad(_ navigationAction: WKNavigationAction) -> NSNumber? {
        guard navigationAction.targetFrame?.isMainFrame ?? true,   // a new window counts, a frame inside the page doesn't
              let url = navigationAction.request.url, url.scheme == "https", let app = bridge?.config.appStartServerURL else { return nil }
        if url.host == app.host, url.path == app.path || url.path == app.path + "/index.html" { return nil }
        UIApplication.shared.open(url)
        return true
    }

    // ---- pictures

    @objc func saveImage(_ call: CAPPluginCall) {
        guard let data = Data(base64Encoded: call.getString("data") ?? "", options: .ignoreUnknownCharacters), UIImage(data: data) != nil else {
            return call.reject("bad data")
        }
        let name = (call.getString("name") ?? "DEUS.png").replacingOccurrences(of: "[\\\\/:*?\"<>|]", with: "_", options: .regularExpression)
        PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
            guard status == .authorized || status == .limited else { return self.share(data, name, call) }
            PHPhotoLibrary.shared().performChanges({
                let options = PHAssetResourceCreationOptions()
                options.originalFilename = name
                PHAssetCreationRequest.forAsset().addResource(with: .photo, data: data, options: options)
            }, completionHandler: { done, _ in
                if done { call.resolve(["saved": true]) } else { self.share(data, name, call) }
            })
        }
    }

    private func share(_ data: Data, _ name: String, _ call: CAPPluginCall) {
        let file = FileManager.default.temporaryDirectory.appendingPathComponent(name)
        do { try data.write(to: file, options: .atomic) } catch { return call.reject("not saved") }
        DispatchQueue.main.async {
            guard let screen = self.screen else { return call.reject("not saved") }
            let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
            sheet.popoverPresentationController?.sourceView = screen.view
            screen.present(sheet, animated: true) { call.resolve(["shared": true]) }
        }
    }
}
