import Foundation

/// A second copy of what must not get lost: finished exercises that still wait for the internet (the outbox in app/app.js).
/// The web view writes its own storage a moment later, and an app that is closed in between forgets them. This copy is a
/// small file that is on the phone before the call returns. It stays out of backups: on another phone it would be old news.
enum Keepsake {

    private static let file: URL? = {
        guard var folder = try? FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
            .appendingPathComponent("kept", isDirectory: true) else { return nil }
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? folder.setResourceValues(values)
        return folder.appendingPathComponent("kept.json")
    }()
    private static let one = NSLock()   // calls from the page come on any thread

    private static func all() -> [String: String] {
        guard let file, let data = try? Data(contentsOf: file) else { return [:] }
        return (try? JSONDecoder().decode([String: String].self, from: data)) ?? [:]
    }

    static func kept(_ key: String) -> String {
        one.lock(); defer { one.unlock() }
        return all()[key] ?? ""
    }

    /// False when it isn't on the phone. No value removes it.
    static func keep(_ value: String?, for key: String) -> Bool {
        one.lock(); defer { one.unlock() }
        guard let file else { return false }
        var now = all()
        now[key] = value
        guard let data = try? JSONEncoder().encode(now) else { return false }
        return (try? data.write(to: file, options: .atomic)) != nil
    }
}
