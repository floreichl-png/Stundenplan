// DayFlow – Übungsvideos. Ein eigener YouTube-Player liegt genau über dem Videofeld der Web-Oberfläche.
// Nötig, weil YouTube Einbettungen ohne Herkunftsadresse ablehnt und die Oberfläche unter dayflow:// läuft.
// Der Player speichert nichts auf dem Mac (keine Cookies, kein Verlauf) und verschwindet beim Schließen.

import AppKit
import WebKit

@MainActor
final class VideoPane: NSObject, WKNavigationDelegate, WKUIDelegate {
    /// Herkunft, die YouTube für Apps verlangt: https:// plus Paketkennung
    static let origin = "https://" + (Bundle.main.bundleIdentifier ?? "local.dayflow.DayFlow").lowercased()
    private weak var host: WKWebView?
    private var player: WKWebView?
    private var keys: Any?

    /// Video öffnen. rect = Lage des Felds in der Oberfläche (CSS-Pixel, Ursprung oben links).
    func open(id: String, rect: [String: Any], over web: WKWebView) -> Bool {
        close()
        guard id.range(of: "^[A-Za-z0-9_-]{11}$", options: .regularExpression) != nil,
              let url = URL(string: "https://www.youtube-nocookie.com/embed/\(id)?rel=0&playsinline=1&autoplay=1&hl=de&cc_lang_pref=de"),
              let parent = web.superview else { return false }
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.mediaTypesRequiringUserActionForPlayback = []
        if #available(macOS 12.3, *) { config.preferences.isElementFullscreenEnabled = true }
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = self
        view.uiDelegate = self
        view.setValue(false, forKey: "drawsBackground")
        view.wantsLayer = true
        view.layer?.cornerRadius = 14
        view.layer?.masksToBounds = true
        host = web
        player = view
        place(rect)
        parent.addSubview(view, positioned: .above, relativeTo: web)
        var request = URLRequest(url: url, timeoutInterval: 20)
        request.setValue(VideoPane.origin, forHTTPHeaderField: "Referer")
        view.load(request)
        // Esc schließt auch dann, wenn zuletzt ins Video geklickt wurde
        keys = NSEvent.addLocalMonitorForEvents(matching: .keyDown) { [weak self] event in
            guard event.keyCode == 53, self?.ownsFocus == true else { return event }
            self?.host?.evaluateJavaScript("DF.ui.closeModal()", completionHandler: nil)
            return nil
        }
        return true
    }

    /// Lage nachführen (Fenstergröße geändert, Text gescrollt).
    func place(_ rect: [String: Any]) {
        guard let web = host, let view = player, let parent = web.superview else { return }
        if #available(macOS 13.0, *), view.fullscreenState != .notInFullscreen { return }
        func n(_ key: String) -> CGFloat { return CGFloat((rect[key] as? NSNumber)?.doubleValue ?? 0) }
        view.frame = web.convert(NSRect(x: n("x"), y: n("y"), width: max(1, n("w")), height: max(1, n("h"))), to: parent).integral
    }

    func close() {
        if let keys = keys { NSEvent.removeMonitor(keys) }
        keys = nil
        guard let view = player else { return }
        player = nil
        view.navigationDelegate = nil
        view.uiDelegate = nil
        view.stopLoading()
        view.loadHTMLString("", baseURL: nil) // beendet den Ton sofort
        view.removeFromSuperview()
        if let web = host { web.window?.makeFirstResponder(web) }
    }

    private var ownsFocus: Bool {
        guard let view = player, let focused = view.window?.firstResponder as? NSView else { return false }
        if #available(macOS 13.0, *), view.fullscreenState != .notInFullscreen { return false }
        return focused.isDescendant(of: view)
    }

    private func failed() {
        close()
        host?.evaluateJavaScript("DF.bodyView.videoFailed()", completionHandler: nil)
    }

    // MARK: Nur der eingebettete Player bleibt in der App, alles andere öffnet der Browser

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else { decisionHandler(.cancel); return }
        if navigationAction.targetFrame?.isMainFrame == false || url.scheme == "about" { decisionHandler(.allow); return }
        if url.host == "www.youtube-nocookie.com", url.path.hasPrefix("/embed/") { decisionHandler(.allow); return }
        openOutside(url)
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        let code = (navigationResponse.response as? HTTPURLResponse)?.statusCode ?? 200
        if navigationResponse.isForMainFrame, code >= 400 {
            decisionHandler(.cancel)
            failed()
            return
        }
        decisionHandler(navigationResponse.canShowMIMEType ? .allow : .cancel)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url { openOutside(url) }
        return nil
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled, webView === player { failed() }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        if webView === player { failed() }
    }

    private func openOutside(_ url: URL) {
        if ["http", "https"].contains((url.scheme ?? "").lowercased()) { _ = NSWorkspace.shared.open(url) }
    }
}
