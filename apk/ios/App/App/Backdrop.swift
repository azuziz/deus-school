import UIKit

/// The colour behind the page. The web app says it (its own light or dark theme) and it is kept, so that the next start
/// shows it before the page is there: no cream flash in the dark theme. The same idea as on Android.
enum Backdrop {

    private static let key = "deus.background"
    private static let fixedKey = "deus.background.fixed"

    /// The colour for the start: the one chosen in the app; without a choice the phone's own light or dark (the launch
    /// screen's colour), which may have changed since the last start.
    static var saved: UIColor {
        guard isFixed, let kept = UserDefaults.standard.string(forKey: key), let color = color(kept) else {
            return UIColor(named: "LaunchBackground") ?? .systemBackground
        }
        return color
    }

    /// Light or dark was chosen in the app, whatever the phone says.
    static var isFixed: Bool { UserDefaults.standard.bool(forKey: fixedKey) }

    /// Keeps "#f6f3ec" for the next start; nil when it isn't a colour.
    static func keep(_ text: String, fixed: Bool) -> UIColor? {
        guard let color = color(text) else { return nil }
        UserDefaults.standard.set(text, forKey: key)
        UserDefaults.standard.set(fixed, forKey: fixedKey)
        return color
    }

    static func color(_ text: String) -> UIColor? {
        guard text.range(of: "^#[0-9a-fA-F]{6}$", options: .regularExpression) != nil, let value = Int(text.dropFirst(), radix: 16) else { return nil }
        return UIColor(red: CGFloat(value >> 16) / 255, green: CGFloat((value >> 8) & 255) / 255, blue: CGFloat(value & 255) / 255, alpha: 1)
    }

    /// Dark enough for a white clock in the status bar.
    static func isDark(_ color: UIColor, in traits: UITraitCollection) -> Bool {
        var red: CGFloat = 0, green: CGFloat = 0, blue: CGFloat = 0, alpha: CGFloat = 0
        color.resolvedColor(with: traits).getRed(&red, green: &green, blue: &blue, alpha: &alpha)
        return 0.299 * red + 0.587 * green + 0.114 * blue < 0.55
    }
}
