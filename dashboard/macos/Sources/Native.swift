// DayFlow – was die Web-Oberfläche vom Mac braucht: Kalender laden (ohne CORS), Sicherungen,
// Menüleiste, Erinnerungen, Dateien speichern, Links öffnen, Übungsvideos. Aufgerufen über die Brücke "native".

import AppKit
import UserNotifications

@MainActor
final class Bridge {
    weak var controller: WebController?
    private let video = VideoPane()

    typealias Reply = (Any?, String?) -> Void

    func handle(_ cmd: String, _ data: [String: Any], reply: @escaping Reply) {
        switch cmd {
        case "ready":
            video.close()
            controller?.markReady()
            controller?.app?.selftest?.pageReady()
            reply(true, nil)
        case "fetch":
            fetch(data["url"] as? String ?? "", reply: reply)
        case "backup":
            guard let text = data["text"] as? String, !text.isEmpty else { reply(false, nil); return }
            if controller?.app?.selftest != nil { reply(false, nil); return }
            do { try Backups.write(text); reply(true, nil) } catch { reply(nil, error.localizedDescription) }
        case "restore":
            reply(controller?.app?.selftest != nil ? nil : Backups.read(), nil)
        case "status":
            let title = data["title"] as? String ?? ""
            let items = data["items"] as? [String] ?? []
            let visible = data["visible"] as? Bool ?? true
            controller?.app?.updateStatus(title: title, items: items, visible: visible && controller?.app?.selftest == nil)
            reply(true, nil)
        case "schedule":
            if controller?.app?.selftest == nil { Reminders.schedule(data["list"] as? [[String: Any]] ?? []) }
            reply(true, nil)
        case "theme":
            let light = (data["mode"] as? String) == "light"
            NSApp.appearance = NSAppearance(named: light ? .aqua : .darkAqua)
            if let hex = data["bg"] as? String, let color = NSColor(hex: hex) {
                controller?.app?.window?.backgroundColor = color
            }
            reply(true, nil)
        case "open":
            if let s = data["url"] as? String, let url = URL(string: s),
               ["http", "https", "mailto"].contains((url.scheme ?? "").lowercased()) {
                _ = NSWorkspace.shared.open(url)
            }
            reply(true, nil)
        case "video":
            // Im Selbsttest bleibt die App ohne Internet
            guard let web = controller?.webView, controller?.app?.selftest == nil,
                  video.open(id: data["id"] as? String ?? "", rect: data["rect"] as? [String: Any] ?? [:], over: web) else {
                reply(nil, "Das Video lässt sich nicht öffnen.")
                return
            }
            reply(true, nil)
        case "videoFrame":
            video.place(data["rect"] as? [String: Any] ?? [:])
            reply(true, nil)
        case "videoClose":
            video.close()
            reply(true, nil)
        case "saveFile":
            saveFile(name: data["name"] as? String ?? "DayFlow.json", text: data["text"] as? String ?? "", reply: reply)
        case "revealBackups":
            let dir = Backups.directory
            try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            _ = NSWorkspace.shared.open(dir)
            reply(true, nil)
        case "info":
            let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "?"
            reply(["version": version, "macOS": ProcessInfo.processInfo.operatingSystemVersionString], nil)
        default:
            reply(nil, "Unbekannter Befehl: \(cmd)")
        }
    }

    /// Kalenderdatei laden. Nur http(s); Zeitlimit 20 s; Antwort als Text.
    private func fetch(_ address: String, reply: @escaping Reply) {
        guard let url = URL(string: address), ["http", "https"].contains((url.scheme ?? "").lowercased()) else {
            reply(nil, "Ungültige Adresse.")
            return
        }
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
        request.setValue("DayFlow/1.2 (macOS)", forHTTPHeaderField: "User-Agent")
        URLSession.shared.dataTask(with: request) { data, response, error in
            let result = Bridge.decode(data, response, error)
            DispatchQueue.main.async { reply(result.text, result.problem) }
        }.resume()
    }

    /// Antwort des Servers → Text oder verständliche Fehlermeldung.
    nonisolated static func decode(_ data: Data?, _ response: URLResponse?, _ error: Error?) -> (text: String?, problem: String?) {
        if let error = error { return (nil, error.localizedDescription) }
        let code = (response as? HTTPURLResponse)?.statusCode ?? 200
        if !(200..<300).contains(code) { return (nil, "Server antwortet mit \(code)") }
        guard let data = data else { return (nil, "Leere Antwort.") }
        return (String(data: data, encoding: .utf8) ?? String(data: data, encoding: .isoLatin1) ?? "", nil)
    }

    private func saveFile(name: String, text: String, reply: @escaping Reply) {
        let panel = NSSavePanel()
        panel.nameFieldStringValue = name
        panel.canCreateDirectories = true
        let finish: (NSApplication.ModalResponse) -> Void = { response in
            guard response == .OK, let url = panel.url else { reply(false, nil); return }
            do {
                try Data(text.utf8).write(to: url, options: .atomic)
                reply(true, nil)
            } catch {
                reply(nil, error.localizedDescription)
            }
        }
        if let window = controller?.app?.window {
            panel.beginSheetModal(for: window, completionHandler: finish)
        } else {
            finish(panel.runModal())
        }
    }
}

/// Automatische Sicherungen in ~/Library/Application Support/DayFlow/Sicherungen:
/// aktuell.json (immer der neueste Stand) und ein Stand pro Tag (die letzten 14 bleiben).
enum Backups {
    static var directory: URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        return base.appendingPathComponent("DayFlow", isDirectory: true).appendingPathComponent("Sicherungen", isDirectory: true)
    }

    static func write(_ text: String) throws {
        let fm = FileManager.default
        let dir = directory
        try fm.createDirectory(at: dir, withIntermediateDirectories: true)
        let data = Data(text.utf8)
        let current = dir.appendingPathComponent("aktuell.json")
        // Schutz: Wird der Stand plötzlich viel kleiner, bleibt der bisherige als eigene Datei erhalten.
        if let attrs = try? fm.attributesOfItem(atPath: current.path),
           let size = (attrs[.size] as? NSNumber)?.intValue, size > 4096, data.count * 3 < size {
            let stamp = Int(Date().timeIntervalSince1970)
            try? fm.copyItem(at: current, to: dir.appendingPathComponent("vorher-\(stamp).json"))
        }
        try data.write(to: current, options: .atomic)
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd"
        try data.write(to: dir.appendingPathComponent("DayFlow-\(formatter.string(from: Date())).json"), options: .atomic)
        let daily = (try? fm.contentsOfDirectory(atPath: dir.path))?
            .filter { $0.hasPrefix("DayFlow-") && $0.hasSuffix(".json") }
            .sorted() ?? []
        if daily.count > 14 {
            for name in daily.prefix(daily.count - 14) {
                try? fm.removeItem(at: dir.appendingPathComponent(name))
            }
        }
    }

    static func read() -> String? {
        return try? String(contentsOf: directory.appendingPathComponent("aktuell.json"), encoding: .utf8)
    }
}

/// Erinnerungen vor Stunden. Die Liste kommt fertig aus der Oberfläche (glance.js).
enum Reminders {
    typealias Item = (id: String, delay: TimeInterval, title: String, body: String)

    static func schedule(_ list: [[String: Any]]) {
        let center = UNUserNotificationCenter.current()
        let now = Date().timeIntervalSince1970 * 1000
        let items: [Item] = list.compactMap { (entry: [String: Any]) -> Item? in
            guard let id = entry["id"] as? String, let at = (entry["at"] as? NSNumber)?.doubleValue else { return nil }
            let delay = (at - now) / 1000
            if delay < 1 { return nil }
            return (id: id, delay: delay, title: entry["title"] as? String ?? "DayFlow", body: entry["body"] as? String ?? "")
        }
        center.getPendingNotificationRequests { requests in
            let old = requests.map { $0.identifier }.filter { $0.hasPrefix("dayflow-") }
            center.removePendingNotificationRequests(withIdentifiers: old)
            if items.isEmpty { return }
            center.requestAuthorization(options: [.alert, .sound]) { granted, _ in
                guard granted else { return }
                for item in items {
                    let content = UNMutableNotificationContent()
                    content.title = item.title
                    content.body = item.body
                    content.sound = .default
                    let trigger = UNTimeIntervalNotificationTrigger(timeInterval: item.delay, repeats: false)
                    center.add(UNNotificationRequest(identifier: item.id, content: content, trigger: trigger), withCompletionHandler: nil)
                }
            }
        }
    }
}

/// JSON-Werte als JavaScript-Literal (für evaluateJavaScript).
enum JSON {
    static func literal(_ value: Any?) -> String {
        guard let value = value, !(value is NSNull) else { return "null" }
        guard JSONSerialization.isValidJSONObject([value]),
              let data = try? JSONSerialization.data(withJSONObject: [value], options: []),
              let text = String(data: data, encoding: .utf8), text.count >= 2 else { return "null" }
        return String(text.dropFirst().dropLast())
    }
}

extension NSColor {
    /// "#101514" oder "#fff" → Farbe
    convenience init?(hex: String) {
        var s = hex.trimmingCharacters(in: .whitespacesAndNewlines)
        if s.hasPrefix("#") { s.removeFirst() }
        if s.count == 3 { s = s.map { "\($0)\($0)" }.joined() }
        guard s.count == 6, let value = UInt32(s, radix: 16) else { return nil }
        self.init(srgbRed: CGFloat((value >> 16) & 0xff) / 255,
                  green: CGFloat((value >> 8) & 0xff) / 255,
                  blue: CGFloat(value & 0xff) / 255,
                  alpha: 1)
    }
}
