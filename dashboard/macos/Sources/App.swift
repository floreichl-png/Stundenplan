// DayFlow – Mac-Hülle. Ein Fenster mit der Web-Oberfläche (dashboard/web), Menüs mit Tastenkürzeln,
// Menüleisten-Eintrag mit der nächsten Stunde, Mitteilungen und automatische Sicherungen.
// Bauen: dashboard/macos/build.sh (braucht nur die Xcode Command Line Tools).

import AppKit
import UserNotifications

@main
struct DayFlowMain {
    @MainActor static func main() {
        let app = NSApplication.shared
        let delegate = AppDelegate()
        app.delegate = delegate
        app.setActivationPolicy(.regular)
        app.run()
        withExtendedLifetime(delegate) {}
    }
}

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, UNUserNotificationCenterDelegate {
    var window: NSWindow!
    var web: WebController!
    var statusItem: NSStatusItem?
    var selftest: Selftest?
    private var terminating = false

    // MARK: Start

    func applicationDidFinishLaunching(_ notification: Notification) {
        let args = CommandLine.arguments
        if let i = args.firstIndex(of: "--selftest"), i + 1 < args.count {
            selftest = Selftest(outputDirectory: URL(fileURLWithPath: args[i + 1]))
        }
        buildMenu()

        web = WebController(app: self, ephemeral: selftest != nil)
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1280, height: 820),
                          styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
                          backing: .buffered, defer: false)
        window.title = "DayFlow"
        window.titlebarAppearsTransparent = true
        window.titleVisibility = .hidden
        window.minSize = NSSize(width: 960, height: 640)
        window.isReleasedWhenClosed = false
        window.backgroundColor = NSColor(hex: "#101514") ?? .windowBackgroundColor
        window.delegate = self

        let container = NSView(frame: NSRect(x: 0, y: 0, width: 1280, height: 820))
        container.autoresizesSubviews = true
        web.webView.frame = container.bounds
        web.webView.autoresizingMask = [.width, .height]
        container.addSubview(web.webView)
        // Über der Web-Oberfläche: unsichtbare Leiste zum Verschieben des Fensters (Titelleiste ist transparent)
        let drag = DragView(frame: NSRect(x: 0, y: container.bounds.height - 30, width: container.bounds.width, height: 30))
        drag.autoresizingMask = [.width, .minYMargin]
        container.addSubview(drag)
        window.contentView = container

        if selftest == nil {
            window.setFrameAutosaveName("DayFlowHauptfenster")
            if !window.setFrameUsingName("DayFlowHauptfenster") { window.center() }
            UNUserNotificationCenter.current().delegate = self
        } else {
            window.center()
        }
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)

        var query = ""
        if selftest != nil { query = "?demo=1&now=2026-12-14T10:40" }
        web.load(query: query)
        selftest?.start(app: self)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        return selftest != nil
    }

    /// Fenster zu: ein laufendes Übungsvideo beenden, sonst spielt der Ton weiter.
    func windowWillClose(_ notification: Notification) {
        web?.webView.evaluateJavaScript("document.getElementById('vid') && DF.ui.closeModal()", completionHandler: nil)
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        if !flag { showWindow() }
        return true
    }

    /// Vor dem Beenden den aktuellen Stand sichern (die Web-Oberfläche liefert ihn als JSON).
    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        if selftest != nil || web == nil { return .terminateNow }
        web.webView.evaluateJavaScript("window.DF && DF.app ? DF.app.flushBackup() : null") { [weak self] result, _ in
            if let text = result as? String, !text.isEmpty { try? Backups.write(text) }
            self?.finishTermination(sender)
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { [weak self] in self?.finishTermination(sender) }
        return .terminateLater
    }

    private func finishTermination(_ sender: NSApplication) {
        if terminating { return }
        terminating = true
        sender.reply(toApplicationShouldTerminate: true)
    }

    // MARK: Aktionen

    @objc func showWindow() {
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    @objc func navigate(_ sender: NSMenuItem) {
        showWindow()
        web.command("nav", sender.representedObject as? String ?? "today")
    }

    @objc func openSettings() {
        showWindow()
        web.command("nav", "settings")
    }

    @objc func refreshFeed() { web.command("refresh", nil) }
    @objc func exportBackup() { showWindow(); web.command("export", nil) }
    @objc func importBackup() { showWindow(); web.command("import", nil) }

    // MARK: Menüs

    private func item(_ menu: NSMenu, _ title: String, _ action: Selector, _ key: String, target: AnyObject? = nil) -> NSMenuItem {
        let it = menu.addItem(withTitle: title, action: action, keyEquivalent: key)
        if let target = target { it.target = target }
        return it
    }

    private func buildMenu() {
        let main = NSMenu()

        let appItem = NSMenuItem()
        main.addItem(appItem)
        let appMenu = NSMenu(title: "DayFlow")
        _ = item(appMenu, "Über DayFlow", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), "")
        appMenu.addItem(.separator())
        _ = item(appMenu, "Einstellungen …", #selector(openSettings), ",", target: self)
        appMenu.addItem(.separator())
        _ = item(appMenu, "DayFlow ausblenden", #selector(NSApplication.hide(_:)), "h")
        let others = item(appMenu, "Andere ausblenden", #selector(NSApplication.hideOtherApplications(_:)), "h")
        others.keyEquivalentModifierMask = [.command, .option]
        _ = item(appMenu, "Alle einblenden", #selector(NSApplication.unhideAllApplications(_:)), "")
        appMenu.addItem(.separator())
        _ = item(appMenu, "DayFlow beenden", #selector(NSApplication.terminate(_:)), "q")
        appItem.submenu = appMenu

        let fileItem = NSMenuItem()
        main.addItem(fileItem)
        let fileMenu = NSMenu(title: "Ablage")
        _ = item(fileMenu, "Sicherung exportieren …", #selector(exportBackup), "e", target: self)
        _ = item(fileMenu, "Sicherung importieren …", #selector(importBackup), "o", target: self)
        fileMenu.addItem(.separator())
        _ = item(fileMenu, "Fenster schließen", #selector(NSWindow.performClose(_:)), "w")
        fileItem.submenu = fileMenu

        let editItem = NSMenuItem()
        main.addItem(editItem)
        let editMenu = NSMenu(title: "Bearbeiten")
        _ = item(editMenu, "Widerrufen", Selector(("undo:")), "z")
        let redo = item(editMenu, "Wiederholen", Selector(("redo:")), "z")
        redo.keyEquivalentModifierMask = [.command, .shift]
        editMenu.addItem(.separator())
        _ = item(editMenu, "Ausschneiden", #selector(NSText.cut(_:)), "x")
        _ = item(editMenu, "Kopieren", #selector(NSText.copy(_:)), "c")
        _ = item(editMenu, "Einsetzen", #selector(NSText.paste(_:)), "v")
        _ = item(editMenu, "Alles auswählen", #selector(NSText.selectAll(_:)), "a")
        editItem.submenu = editMenu

        let viewItem = NSMenuItem()
        main.addItem(viewItem)
        let viewMenu = NSMenu(title: "Darstellung")
        for (title, id, key) in [("Heute", "today", "1"), ("Stundenplan", "week", "2"), ("Ernährung", "food", "3"), ("Körper", "body", "4"), ("Erfolge", "progress", "5")] {
            let it = item(viewMenu, title, #selector(navigate(_:)), key, target: self)
            it.representedObject = id
        }
        viewMenu.addItem(.separator())
        _ = item(viewMenu, "Stundenplan aktualisieren", #selector(refreshFeed), "r", target: self)
        viewMenu.addItem(.separator())
        let full = item(viewMenu, "Vollbild", #selector(NSWindow.toggleFullScreen(_:)), "f")
        full.keyEquivalentModifierMask = [.command, .control]
        viewItem.submenu = viewMenu

        let winItem = NSMenuItem()
        main.addItem(winItem)
        let winMenu = NSMenu(title: "Fenster")
        _ = item(winMenu, "Im Dock ablegen", #selector(NSWindow.performMiniaturize(_:)), "m")
        _ = item(winMenu, "Zoomen", #selector(NSWindow.performZoom(_:)), "")
        winMenu.addItem(.separator())
        _ = item(winMenu, "DayFlow", #selector(showWindow), "0", target: self)
        winItem.submenu = winMenu
        NSApp.windowsMenu = winMenu

        NSApp.mainMenu = main
    }

    // MARK: Menüleiste

    func updateStatus(title: String, items: [String], visible: Bool) {
        if !visible {
            if let s = statusItem { NSStatusBar.system.removeStatusItem(s); statusItem = nil }
            return
        }
        if statusItem == nil {
            let s = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
            if let button = s.button {
                let image = NSImage(systemSymbolName: "graduationcap.fill", accessibilityDescription: "DayFlow")
                image?.isTemplate = true
                button.image = image
                button.imagePosition = .imageLeading
            }
            statusItem = s
        }
        statusItem?.button?.title = title.isEmpty ? "" : " " + title
        let menu = NSMenu()
        menu.autoenablesItems = false
        for (index, text) in items.enumerated() {
            let it = NSMenuItem(title: text, action: #selector(showWindow), keyEquivalent: "")
            it.target = self
            if index == 0 { it.isEnabled = false }
            menu.addItem(it)
        }
        if !items.isEmpty { menu.addItem(.separator()) }
        let open = NSMenuItem(title: "DayFlow öffnen", action: #selector(showWindow), keyEquivalent: "")
        open.target = self
        menu.addItem(open)
        let refresh = NSMenuItem(title: "Stundenplan aktualisieren", action: #selector(refreshFeed), keyEquivalent: "")
        refresh.target = self
        menu.addItem(refresh)
        menu.addItem(.separator())
        menu.addItem(NSMenuItem(title: "DayFlow beenden", action: #selector(NSApplication.terminate(_:)), keyEquivalent: ""))
        statusItem?.menu = menu
    }

    // MARK: Mitteilungen auch zeigen, wenn DayFlow vorne ist

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        completionHandler([.banner, .sound])
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                            withCompletionHandler completionHandler: @escaping () -> Void) {
        DispatchQueue.main.async { [weak self] in self?.showWindow() }
        completionHandler()
    }
}

/// Unsichtbare Fläche oben im Fenster: zieht das Fenster; Doppelklick wie in den Systemeinstellungen
/// (Zoomen, Ablegen im Dock oder nichts).
final class DragView: NSView {
    override var mouseDownCanMoveWindow: Bool { return true }

    override func mouseDown(with event: NSEvent) {
        guard event.clickCount == 2 else {
            window?.performDrag(with: event)
            return
        }
        switch UserDefaults.standard.string(forKey: "AppleActionOnDoubleClick") ?? "Maximize" {
        case "Minimize": window?.performMiniaturize(nil)
        case "None": break
        default: window?.performZoom(nil)
        }
    }

    /// Scrollen über der Leiste geht an die Web-Oberfläche darunter weiter.
    override func scrollWheel(with event: NSEvent) {
        if let web = superview?.subviews.first(where: { $0 !== self }) { web.scrollWheel(with: event) } else { super.scrollWheel(with: event) }
    }
}
