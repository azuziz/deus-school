import Capacitor
import Photos
import UIKit

/// The app's own native part, for app/platform.js. The same name and methods as on Android (DeusScreenPlugin.java):
///  - secure: tasks without screenshots, as far as iOS goes (ScreenGuard).
///  - setBackground: the web app's background colour, kept for the next start (Backdrop).
///  - saveImage: a picture (the DEUS Sprechen certificate) into the photos; without the permission the share sheet.
///  - haptic: a light tick for a tap, iPhone's own patterns for success, warning, error. Android uses navigator.vibrate,
///    which no iPhone has; DeusViewController gives the page one that ends up here.
///  - toBackground: Android's back button. An iPhone app can't leave by itself: does nothing.
@objc(DeusScreenPlugin)
public class DeusScreenPlugin: CAPInstancePlugin, CAPBridgedPlugin {

    public let identifier = "DeusScreenPlugin"
    public let jsName = "DeusScreen"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "secure", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setBackground", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveImage", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "haptic", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "toBackground", returnType: CAPPluginReturnPromise),
    ]

    weak var screen: DeusViewController?
    private lazy var tick = UISelectionFeedbackGenerator()
    private lazy var result = UINotificationFeedbackGenerator()

    @objc func secure(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        DispatchQueue.main.async {
            self.screen?.screenGuard?.set(on)
            call.resolve()
        }
    }

    @objc func setBackground(_ call: CAPPluginCall) {
        guard let color = Backdrop.keep(call.getString("color") ?? "") else { return call.reject("bad colour") }
        DispatchQueue.main.async {
            self.screen?.paint(color)
            self.screen?.pageIsThere()   // the web app sets its theme as the first thing it does
            call.resolve()
        }
    }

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

    @objc func toBackground(_ call: CAPPluginCall) { call.resolve() }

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
