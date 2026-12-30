import AppKit
import WebKit
import Metal
let js = """
(function(){ var out={}; ['webgl2','webgl'].forEach(function(t){ var c=document.createElement('canvas'); c.width=c.height=8; var msg=''; c.addEventListener('webglcontextcreationerror',function(e){msg=e.statusMessage}); var g=c.getContext(t); var r={null:!g,msg:msg}; if(g){ r.lost=g.isContextLost(); g.clearColor(1,0,0,1); g.clear(g.COLOR_BUFFER_BIT); var p=new Uint8Array(4); g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,p); r.px=Array.from(p); r.lost2=g.isContextLost(); r.ren=g.getParameter(g.RENDERER);} out[t]=r; }); out.type2=typeof WebGL2RenderingContext; out.gpu=typeof navigator.gpu; return JSON.stringify(out);})()
"""
final class H: NSObject, WKURLSchemeHandler {
  func webView(_ w: WKWebView, start t: WKURLSchemeTask) { let d = Data("<!doctype html><p>x".utf8); t.didReceive(URLResponse(url: t.request.url!, mimeType: "text/html", expectedContentLength: d.count, textEncodingName: "utf-8")); t.didReceive(d); t.didFinish() }
  func webView(_ w: WKWebView, stop t: WKURLSchemeTask) {}
}
setvbuf(stdout, nil, _IONBF, 0)
let dev = MTLCreateSystemDefaultDevice()
print("PROBE Metal:", dev?.name ?? "keins", "alle:", MTLCopyAllDevices().map { $0.name })
if let d = dev { print("PROBE Familien: mac2", d.supportsFamily(.mac2), "metal3", d.supportsFamily(.metal3), "apple1", d.supportsFamily(.apple1), "common3", d.supportsFamily(.common3)) }
let app = NSApplication.shared; app.setActivationPolicy(.regular)
var keep: [Any] = []
func make(_ name: String, scheme: Bool, ephemeral: Bool, clear: Bool, window: Bool, after: Double) {
  let c = WKWebViewConfiguration(); if scheme { c.setURLSchemeHandler(H(), forURLScheme: "dayflow") }
  if ephemeral { c.websiteDataStore = .nonPersistent() }
  let w = WKWebView(frame: NSRect(x: 0, y: 0, width: 400, height: 300), configuration: c)
  if clear { w.setValue(false, forKey: "drawsBackground") }
  if window { let n = NSWindow(contentRect: w.frame, styleMask: [.titled], backing: .buffered, defer: false); n.isReleasedWhenClosed = false; n.contentView = w; n.makeKeyAndOrderFront(nil); keep.append(n) }
  keep.append(w)
  if scheme { w.load(URLRequest(url: URL(string: "dayflow://localhost/")!)) } else { w.loadHTMLString("<!doctype html><p>x", baseURL: URL(string: "https://example.com/")) }
  for k in [after, after + 6] { DispatchQueue.main.asyncAfter(deadline: .now() + k) { w.evaluateJavaScript(js) { r, e in print("PROBE \(name) @\(k):", r as? String ?? "\(String(describing: e))") } } }
}
make("schlicht", scheme: false, ephemeral: false, clear: false, window: true, after: 3)
make("schema", scheme: true, ephemeral: false, clear: false, window: true, after: 4)
make("app-gleich", scheme: true, ephemeral: true, clear: true, window: true, after: 5)
make("ohne-fenster", scheme: false, ephemeral: false, clear: false, window: false, after: 6)
DispatchQueue.main.asyncAfter(deadline: .now() + 16) { exit(0) }
app.activate(ignoringOtherApps: true)
app.run()
