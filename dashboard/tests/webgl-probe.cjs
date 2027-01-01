// Prüft, ob und wie WebGL 2 in dieser Umgebung läuft (Hilfe bei Problemen mit dem Hologramm).
// Aufruf: BROWSER=webkit node dashboard/tests/webgl-probe.cjs
'use strict';
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const WEB = path.join(__dirname, '..', 'web'), engine = process.env.BROWSER || 'chromium';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
(async () => {
  const s = http.createServer((q, r) => { const u = q.url.split('?')[0]; if (u === '/leer.html') { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html><body>'); return; } fs.readFile(path.join(WEB, u), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(u)] || 'application/octet-stream' }); r.end(d); }); }).listen(0, '127.0.0.1');
  await new Promise(r => s.once('listening', r));
  const base = `http://127.0.0.1:${s.address().port}/`, b = await require('playwright')[engine].launch();
  console.log(engine, b.version());
  const page = async url => { const p = await b.newPage(); p.on('console', m => console.log('   Konsole:', m.text().slice(0, 200))); await p.goto(base + url); return p; };
  const p = await page('leer.html');
  for (const [name, attr] of [['ohne Angaben', {}], ['ohne Kantenglättung', { antialias: false }], ['low-power', { powerPreference: 'low-power' }], ['high-performance', { powerPreference: 'high-performance' }]]) {
    console.log(name + ':', JSON.stringify(await p.evaluate(async a => {
      const c = document.createElement('canvas'); c.width = c.height = 64; document.body.append(c);
      let ev = ''; c.addEventListener('webglcontextlost', e => { ev = 'verloren ' + e.statusMessage; }); c.addEventListener('webglcontextcreationerror', e => { ev = 'nicht erstellt ' + e.statusMessage; });
      const gl = c.getContext('webgl2', a); if (!gl) return { gl: null, ev };
      const lost0 = gl.isContextLost(), x = gl.getExtension('WEBGL_debug_renderer_info');
      gl.clearColor(1, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      await new Promise(r => setTimeout(r, 500));
      return { gleichVerloren: lost0, spaeterVerloren: gl.isContextLost(), pixel: [...px], ev, renderer: x && gl.getParameter(x.UNMASKED_RENDERER_WEBGL) };
    }, attr)));
  }
  const q = await page('index.html?demo=1&view=body'), t0 = Date.now();
  await q.waitForFunction(() => /bereit|Fehler/.test(DF.bodyView.status()), null, { timeout: 25000 }).catch(() => {});
  console.log('App:', await q.evaluate(() => DF.bodyView.status()), Date.now() - t0 + ' ms');
  await b.close(); s.close();
})().catch(e => { console.error(e); process.exit(1); });
