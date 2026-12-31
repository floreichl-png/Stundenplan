// DayFlow für Windows: Tests der Hülle (dashboard/windows).
//   node dashboard/tests/windows.cjs lib    nur die Teile ohne Electron
//   node dashboard/tests/windows.cjs        zusätzlich die App (braucht playwright und npm ci in dashboard/windows)
// DAYFLOW_EXE=<Pfad>  testet die installierte App statt des Quelltexts
// SHOTS=<Ordner>      speichert Bildschirmfotos aller Ansichten
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');

const DIR = path.join(__dirname, '..', 'windows');
const FIX = path.join(__dirname, 'fixtures');
const lib = require(path.join(DIR, 'lib.cjs'));
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'dayflow-'));
const wait = ms => new Promise(r => setTimeout(r, ms));
async function until(what, fn, ms = 15000) {
  for (const end = Date.now() + ms; Date.now() < end; await wait(100)) { const v = await fn(); if (v) return v; }
  throw new Error('Zeit um: ' + what);
}

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

/* ---------------- Ohne Electron ---------------- */
test('Dateien: nur innerhalb der Oberfläche', () => {
  const root = path.join(temp, 'web');
  assert.equal(lib.resolveFile(root, 'dayflow://localhost/'), path.join(root, 'index.html'));
  assert.equal(lib.resolveFile(root, 'dayflow://localhost/js/app.js?x=1'), path.join(root, 'js', 'app.js'));
  for (const bad of ['/..%2f..%2fgeheim.txt', '/%2e%2e%2fgeheim.txt', '/%E0%A4%A']) assert.equal(lib.resolveFile(root, 'dayflow://localhost' + bad), null, bad);
  assert.equal(lib.mimeType('a/B.JS'), 'text/javascript; charset=utf-8');
});
test('Adressen: eigene Seiten, Web und Fremdes unterscheiden', () => {
  assert.ok(lib.isOwn('dayflow://localhost/index.html'));
  assert.ok(!lib.isOwn('dayflow://localhost.example.org/') && !lib.isOwn('https://localhost/') && !lib.isOwn(''));
  assert.ok(lib.isExternal('mailto:a@b.de') && lib.isExternal('https://x.de'));
  assert.ok(!lib.isExternal('file:///C:/Windows/System32/calc.exe') && !lib.isExternal('ms-settings:') && !lib.isWeb('mailto:a@b.de'));
});
test('Texte: UTF-8 und Latin-1, verständliche Netzfehler', () => {
  assert.equal(lib.decodeText(Buffer.from('Übung')), 'Übung');
  assert.equal(lib.decodeText(Buffer.from('Übung', 'latin1')), 'Übung');
  assert.match(lib.netMessage(new Error('net::ERR_INTERNET_DISCONNECTED')), /Internet/);
  assert.equal(lib.netMessage(new Error('Sonstiges')), 'Sonstiges');
  assert.ok(lib.tooltip('x'.repeat(300)).length <= 127);
});
test('Sicherungen: aktueller Stand, 14 Tage, Schutz vor plötzlichem Schrumpfen', () => {
  const dir = path.join(temp, 'sicherungen');
  assert.equal(lib.readBackup(dir), null);
  for (let d = 1; d <= 20; d++) lib.writeBackup(dir, 'x'.repeat(6000) + d, new Date(2026, 11, d, 12));
  assert.equal(lib.readBackup(dir), 'x'.repeat(6000) + 20);
  const daily = () => fs.readdirSync(dir).filter(n => n.startsWith('DayFlow-')).sort();
  assert.equal(daily().length, 14); assert.equal(daily()[0], 'DayFlow-2026-12-07.json');
  lib.writeBackup(dir, 'klein', new Date(2026, 11, 20, 13));
  const kept = fs.readdirSync(dir).filter(n => n.startsWith('vorher-'));
  assert.equal(kept.length, 1); assert.equal(fs.readFileSync(path.join(dir, kept[0]), 'utf8').length, 6002);
  assert.ok(!fs.readdirSync(dir).some(n => n.endsWith('.neu')));
});
test('Erinnerungen: fällig, später, im Ruhezustand verpasst', () => {
  const now = 1e12, list = lib.plan([{ id: 'a', at: now + 1000 }, { id: 'b', at: now + 9e5 }, { id: 'alt', at: now - 1 }, null, { at: now + 5 }], now);
  assert.deepEqual(list.map(r => r.id), ['a', 'b']);
  assert.deepEqual(lib.due(list, now).due, []);
  const r = lib.due(list, now + 2000);
  assert.deepEqual([r.due.map(x => x.id), r.rest.map(x => x.id)], [['a'], ['b']]);
  assert.deepEqual(lib.due(list, now + 8e5).due, [], 'nach mehr als fünf Minuten nicht mehr');
});

test('Brücke: Ergebnis und Fehler kommen in der Oberfläche an', async () => {
  globalThis.dayflowWindows = { call: async (cmd, d) => (cmd === 'fetch' ? { error: 'Server antwortet mit 404' } : { result: [cmd, d.text] }) };
  try {
    require(path.join(__dirname, '..', 'web', 'js', 'native.js'));
    const native = globalThis.DF.native;
    assert.ok(native.has && native.windows);
    assert.deepEqual(await native.backup('x'), ['backup', 'x']);
    await assert.rejects(native.fetchText('https://x.de'), /404/);
  } finally { delete globalThis.dayflowWindows; }
});

/* ---------------- Die App ---------------- */
if (process.argv[2] !== 'lib') {
  const { _electron } = require('playwright');
  const exe = process.env.DAYFLOW_EXE;
  const shots = process.env.SHOTS;
  const data = path.join(temp, 'daten');
  const backups = path.join(data, 'Sicherungen');
  let app, page, errors, feed;

  async function launch() {
    const args = [...(exe ? [] : [DIR]), '--daten', data, ...(process.platform === 'linux' ? ['--no-sandbox', '--enable-unsafe-swiftshader'] : [])];
    app = await _electron.launch({ executablePath: exe || require(path.join(DIR, 'node_modules', 'electron')), args, timeout: 60000 });
    page = await app.firstWindow();
    errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(e.message));
    await page.waitForFunction(() => window.DF && DF.app && DF.app._state && DF.app._state.view);
    await page.waitForTimeout(500);
  }
  const quit = async () => { const p = app.process(), gone = new Promise(r => p.once('exit', r)); app.evaluate(({ app: a }) => a.quit()).catch(() => {}); await gone; };
  const snap = () => page.evaluate(() => DF.app.snapshot());
  const shot = async name => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: path.join(shots, name + '.jpg'), type: 'jpeg', quality: 60 }); } };
  const clean = async () => assert.deepEqual([...errors, ...(await snap()).errors], [], 'keine Fehler in der Konsole');

  test('App: Einführung in Windows-Worten, Feed über die Hülle laden', async () => {
    const server = http.createServer((req, res) => {
      const file = { '/Stundenplan.ics': 'sample.ics', '/Stundenplan-arbeiten.ics': 'sample-arbeiten.ics' }[req.url];
      res.writeHead(file ? 200 : 404); res.end(file ? fs.readFileSync(path.join(FIX, file)) : '');
    });
    await new Promise(r => server.listen(0, '127.0.0.1', r)); server.unref();
    feed = `http://127.0.0.1:${server.address().port}/Stundenplan.ics`;
    await launch();
    assert.match(await page.locator('.modal').innerText(), /schon auf dem Mac/);
    await shot('0-einfuehrung');
    await page.fill('#onbName', 'Test');
    await page.click('[data-action="onb-next"]');
    await page.fill('#onbUrl', feed.replace('Stundenplan.ics', 'fehlt.ics'));
    await page.click('[data-action="onb-feed"]');
    await until('Fehlermeldung', async () => /404/.test(await page.locator('.modal').innerText()));
    await page.fill('#onbUrl', feed);
    await page.click('[data-action="onb-feed"]');
    await until('Stundenplan', async () => (await snap()).lessons > 0);
    await until('Schritt 3', () => page.locator('[data-action="food-demo-on"]').count());
    await page.click('[data-action="food-demo-on"]');
    await page.click('[data-action="onb-done"]');
    assert.equal((await snap()).food, true);
    await clean();
  });

  test('App: alle Ansichten, Hologramm läuft, FoodFlow ist eingebettet', async () => {
    for (const [key, view] of [['1', 'today'], ['2', 'week'], ['3', 'food'], ['4', 'body'], ['5', 'progress'], [',', 'settings']]) {
      await page.evaluate(() => document.getElementById('view').focus());
      await page.keyboard.press('Control+' + key);
      await until(view, async () => (await snap()).view === view);
      if (view === 'body') await until('Hologramm', async () => (await snap()).holo === 'bereit', 60000);
      await page.waitForTimeout(view === 'food' || view === 'body' ? 2500 : 700);
      await shot(key.replace(',', '6') + '-' + view);
      if (view === 'food') assert.ok((await page.frame({ url: /foodflow/ }).locator('body').innerText()).length > 100, 'FoodFlow zeigt Inhalt');
    }
    const text = await page.locator('body').innerText();
    assert.match(text, /auf diesem PC/); assert.match(text, /Infobereich/); assert.match(text, /Strg\+1/);
    assert.doesNotMatch(text, /Menüleiste|⌘|diesem Mac/);
    await clean();
  });

  test('App: Sicherung automatisch, Export und Import', async () => {
    await until('automatische Sicherung', () => lib.readBackup(backups));
    assert.equal(JSON.parse(lib.readBackup(backups)).dayflow.profile.name, 'Test');
    const file = path.join(temp, 'export.json');
    await app.evaluate(({ dialog }, filePath) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath }); }, file);
    await page.click('[data-action="export-all"]');
    await until('Export', () => fs.existsSync(file));
    assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).dayflow.timetable.url, feed);
    await clean();
  });

  test('App: Fenster schließen lässt sie im Infobereich weiterlaufen', async () => {
    const visible = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible());
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
    await until('Fenster versteckt', async () => !(await visible()));
    assert.ok(fs.existsSync(path.join(data, 'hinweis-infobereich')));
    await app.evaluate(({ app: a }) => { a.emit('second-instance'); });
    await until('Fenster wieder da', visible);
  });

  test('App: Fremdes bleibt draußen', async () => {
    await app.evaluate(({ shell }) => { global.opened = []; shell.openExternal = async u => { global.opened.push(u); }; });
    await page.evaluate(() => { DF.native.open('https://example.org/a'); DF.native.open('file:///C:/x.exe'); window.open('https://example.org/b'); location.href = 'https://example.org/c'; });
    await until('Links im Browser', () => app.evaluate(() => global.opened.length === 3));
    assert.match(page.url(), /^dayflow:\/\/localhost\//);
    assert.equal(await page.evaluate(() => typeof require + typeof process), 'undefinedundefined');
    await assert.rejects(page.evaluate(() => DF.native.fetchText('file:///C:/Windows/win.ini')), /Ungültige Adresse/);
  });

  test('App: Neustart behält alles, leerer Speicher wird wiederhergestellt', async () => {
    await quit(); await launch();
    assert.equal(await page.evaluate(() => DF.app._state.df.profile.name), 'Test');
    await quit();
    for (const name of fs.readdirSync(data)) if (name !== 'Sicherungen') fs.rmSync(path.join(data, name), { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
    await launch();
    assert.equal(await page.evaluate(() => DF.app._state.df.profile.name), 'Test');
    await until('Stundenplan', async () => (await snap()).lessons > 0);
    await quit();
  });

  test('App: Umzug vom Mac – Sicherung gleich in der Einführung einspielen', async () => {
    fs.rmSync(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
    await launch();
    const chooser = page.waitForEvent('filechooser');
    await page.click('[data-action="import-all"]');
    await (await chooser).setFiles(path.join(temp, 'export.json'));
    await until('Einführung zu', async () => !(await page.locator('.modal').count()));
    await until('Stundenplan', async () => (await snap()).lessons > 0);
    const s = await snap();
    assert.deepEqual([s.view, s.food], ['today', true]);
    await shot('7-nach-import');
    await clean();
    await quit();
  });
}

(async () => {
  let failed = 0;
  for (const [name, fn] of tests) {
    try { await fn(); console.log('✓ ' + name); } catch (e) { failed++; console.log('✗ ' + name + '\n  ' + (e.stack || e)); }
  }
  try { fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch (e) { /* egal */ }
  console.log(failed ? `${failed} von ${tests.length} Tests fehlgeschlagen` : `Alle ${tests.length} Tests bestanden`);
  process.exit(failed ? 1 : 0);
})();
