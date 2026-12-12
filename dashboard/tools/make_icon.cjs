// Erzeugt dashboard/macos/AppIcon.icns aus dashboard/web/assets/icon.svg (Playwright + Chromium).
// Aufruf im Repository-Stamm: node dashboard/tools/make_icon.cjs
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const svg = fs.readFileSync(path.join(ROOT, 'web', 'assets', 'icon.svg'), 'utf8');
// ICNS-Typen mit PNG-Inhalt (macOS 10.7+)
const TYPES = [['icp4', 16], ['icp5', 32], ['icp6', 64], ['ic07', 128], ['ic08', 256], ['ic09', 512], ['ic10', 1024], ['ic11', 32], ['ic12', 64], ['ic13', 256], ['ic14', 512]];

(async () => {
  const browser = await chromium.launch();
  const cache = new Map();
  for (const size of [...new Set(TYPES.map(t => t[1]))]) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await page.setContent(`<html><body style="margin:0;background:transparent"><img style="display:block;width:${size}px;height:${size}px" src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}"></body></html>`);
    await page.waitForTimeout(100);
    cache.set(size, await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } }));
    await page.close();
  }
  await browser.close();
  const chunks = TYPES.map(([type, size]) => {
    const png = cache.get(size), head = Buffer.alloc(8);
    head.write(type, 0, 'ascii'); head.writeUInt32BE(png.length + 8, 4);
    return Buffer.concat([head, png]);
  });
  const body = Buffer.concat(chunks), head = Buffer.alloc(8);
  head.write('icns', 0, 'ascii'); head.writeUInt32BE(body.length + 8, 4);
  const out = path.join(ROOT, 'macos', 'AppIcon.icns');
  fs.writeFileSync(out, Buffer.concat([head, body]));
  fs.writeFileSync(path.join(ROOT, 'web', 'assets', 'icon-256.png'), cache.get(256));
  console.log('AppIcon.icns geschrieben:', out, (body.length / 1024).toFixed(0) + ' KB');
})();
