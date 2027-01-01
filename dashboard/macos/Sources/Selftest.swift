// DayFlow – Selbsttest für die Prüfung auf einem Mac ohne Bedienung (z. B. GitHub Actions):
//   DayFlow.app/Contents/MacOS/DayFlow --selftest <Ordner>
// Lädt die Oberfläche mit Beispieldaten in einem flüchtigen Speicher, öffnet jede Ansicht, speichert
// Bildschirmfotos und das Ergebnis (selftest.json) und beendet sich mit 0 (ok) oder 1 (Fehler).

import AppKit
import WebKit

@MainActor
final class Selftest {
    private let output: URL
    private weak var app: AppDelegate?
    private var started = false
    private let views = ["today", "week", "food", "body", "progress", "settings"]

    init(outputDirectory: URL) {
        output = outputDirectory
    }

    func start(app: AppDelegate) {
        self.app = app
        try? FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
        print("DayFlow-Selbsttest: Ausgabe nach \(output.path)")
        DispatchQueue.main.asyncAfter(deadline: .now() + 30) { [weak self] in
            guard let self = self, !self.started else { return }
            self.finish(ok: false, summary: ["error": "Die Oberfläche hat sich nicht innerhalb von 30 Sekunden gemeldet."])
        }
    }

    func pageReady() {
        if started { return }
        started = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) { [weak self] in self?.step(0) }
    }

    private func step(_ index: Int) {
        guard let web = app?.web else { return }
        if index >= views.count {
            web.webView.evaluateJavaScript("JSON.stringify(DF.app.snapshot())") { [weak self] result, error in
                let text = result as? String ?? "{}"
                let data = Data(text.utf8)
                let parsed = (try? JSONSerialization.jsonObject(with: data, options: [])) as? [String: Any] ?? [:]
                let errors = parsed["errors"] as? [Any] ?? []
                let lessons = (parsed["lessons"] as? NSNumber)?.intValue ?? 0
                let ok = error == nil && errors.isEmpty && lessons > 0
                self?.finish(ok: ok, summary: parsed)
            }
            return
        }
        let view = views[index]
        web.command("nav", view)
        if view == "body" {
            awaitHologram(until: Date().addingTimeInterval(25)) { [weak self] in
                self?.snapshot(name: view) { self?.step(index + 1) }
            }
            return
        }
        let wait: Double = view == "food" ? 3.0 : 1.2
        DispatchQueue.main.asyncAfter(deadline: .now() + wait) { [weak self] in
            self?.snapshot(name: view) { self?.step(index + 1) }
        }
    }

    /// Wartet, bis das Hologramm steht (oder die Zeit um ist), und dann noch kurz auf das erste Bild.
    private func awaitHologram(until deadline: Date, then next: @escaping () -> Void) {
        app?.web.webView.evaluateJavaScript("DF.bodyView.status()") { [weak self] result, _ in
            let ready = (result as? String) == "bereit"
            DispatchQueue.main.asyncAfter(deadline: .now() + (ready ? 1.5 : 0.5)) {
                if ready || Date() > deadline { next() } else { self?.awaitHologram(until: deadline, then: next) }
            }
        }
    }

    private func snapshot(name: String, then next: @escaping () -> Void) {
        guard let web = app?.web else { next(); return }
        web.webView.takeSnapshot(with: nil) { [weak self] image, _ in
            if let self = self, let image = image, let tiff = image.tiffRepresentation,
               let rep = NSBitmapImageRep(data: tiff), let png = rep.representation(using: .png, properties: [:]) {
                try? png.write(to: self.output.appendingPathComponent("\(name).png"))
                print("  Bild gespeichert: \(name).png")
            } else {
                print("  Kein Bild für \(name)")
            }
            next()
        }
    }

    private func finish(ok: Bool, summary: [String: Any]) {
        var result = summary
        result["ok"] = ok
        if let data = try? JSONSerialization.data(withJSONObject: result, options: [.prettyPrinted]) {
            try? data.write(to: output.appendingPathComponent("selftest.json"))
            if let text = String(data: data, encoding: .utf8) { print(text) }
        }
        print(ok ? "DayFlow-Selbsttest: OK" : "DayFlow-Selbsttest: FEHLER")
        fflush(stdout)
        exit(ok ? 0 : 1)
    }
}
