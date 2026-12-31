// DayFlow – Windows-Hülle (Electron). Gegenstück zu dashboard/macos/Sources: ein Fenster mit der
// Web-Oberfläche (dashboard/web), Symbol im Infobereich mit der nächsten Stunde, Mitteilungen,
// automatische Sicherungen und Tastenkürzel.
//   npm start                      im Ordner dashboard/windows ausprobieren
//   DayFlow.exe --daten <Ordner>   eigener Datenordner (für Tests)
'use strict';
const { app, BrowserWindow, Menu, Notification, Tray, dialog, ipcMain, nativeImage, nativeTheme, net, protocol, screen, session, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const lib = require('./lib.cjs');

const WEB = app.isPackaged ? path.join(process.resourcesPath, 'web') : path.join(__dirname, '..', 'web');
const ICON = path.join(__dirname, 'build', 'icon.ico');
const START = 'dayflow://localhost/index.html';
const BAR = 32; // Höhe der Fensterknöpfe

const dataArg = process.argv.indexOf('--daten');
if (dataArg > 0 && process.argv[dataArg + 1]) app.setPath('userData', path.resolve(process.argv[dataArg + 1]));
const DATA = app.getPath('userData');
const BACKUPS = path.join(DATA, 'Sicherungen');
const WINDOW_FILE = path.join(DATA, 'fenster.json');

let win = null, tray = null, reminders = [], quitting = false;

app.setAppUserModelId('local.dayflow.DayFlow'); // gleich wie appId: Mitteilungen laufen unter „DayFlow“
protocol.registerSchemesAsPrivileged([{ scheme: 'dayflow', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

/* ---------- Fenster ---------- */
function savedWindow() {
  try {
    const s = JSON.parse(fs.readFileSync(WINDOW_FILE, 'utf8')), b = s.bounds;
    const area = screen.getDisplayMatching(b).workArea;
    const visible = b.x < area.x + area.width - 80 && b.x + b.width > area.x + 80 && b.y >= area.y - 10 && b.y < area.y + area.height - 60;
    return visible ? s : null; // zum Beispiel: zweiter Bildschirm ist nicht mehr angeschlossen
  } catch (e) { return null; }
}
function rememberWindow() {
  if (!win || win.isDestroyed()) return;
  try { fs.writeFileSync(WINDOW_FILE, JSON.stringify({ bounds: win.getNormalBounds(), maximized: win.isMaximized() })); } catch (e) { /* nicht schlimm */ }
}
function createWindow() {
  const saved = savedWindow();
  win = new BrowserWindow({
    width: 1280, height: 820, ...(saved ? saved.bounds : {}),
    minWidth: 960, minHeight: 640, show: false, title: 'DayFlow', icon: ICON, backgroundColor: '#101514',
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#00000000', symbolColor: '#ffffff', height: BAR },
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false }
  });
  win.once('ready-to-show', () => { if (saved && saved.maximized) win.maximize(); win.show(); });
  // Schließen beendet DayFlow nicht, solange das Symbol im Infobereich da ist: Erinnerungen laufen weiter.
  win.on('close', e => {
    rememberWindow();
    if (quitting) return;
    e.preventDefault();
    if (tray) { win.hide(); hintOnce(); } else app.quit();
  });
  win.on('session-end', rememberWindow);

  const web = win.webContents;
  const external = url => { if (lib.isExternal(url)) shell.openExternal(url); };
  web.setWindowOpenHandler(({ url }) => { external(url); return { action: 'deny' }; });
  web.on('will-frame-navigate', e => { if (!lib.isOwn(e.url)) { e.preventDefault(); external(e.url); } });
  web.on('render-process-gone', () => { if (!quitting) web.reload(); });
  web.on('context-menu', (e, p) => {
    if (!p.isEditable && !p.selectionText) return;
    Menu.buildFromTemplate([
      ...(p.isEditable ? [{ role: 'cut', label: 'Ausschneiden', enabled: p.editFlags.canCut }] : []),
      { role: 'copy', label: 'Kopieren', enabled: p.editFlags.canCopy },
      ...(p.isEditable ? [{ role: 'paste', label: 'Einfügen', enabled: p.editFlags.canPaste }] : []),
      { role: 'selectAll', label: 'Alles auswählen' }
    ]).popup({ window: win });
  });
  win.loadURL(START);
}
function showWindow() {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
}
function command(name, arg) {
  if (win && !win.isDestroyed()) win.webContents.executeJavaScript(`window.DF && DF.app && DF.app.command(${JSON.stringify(name)}, ${JSON.stringify(arg || null)})`).catch(() => {});
}
/** Beim ersten Schließen einmal sagen, wo DayFlow geblieben ist. */
function hintOnce() {
  const file = path.join(DATA, 'hinweis-infobereich');
  if (fs.existsSync(file)) return;
  try { fs.writeFileSync(file, ''); } catch (e) { return; }
  notify('DayFlow läuft weiter', 'Du findest es unten rechts im Infobereich. Rechtsklick auf das Symbol beendet es.');
}

/** Unsichtbares Menü: liefert die Tastenkürzel, auch wenn FoodFlow gerade den Fokus hat. */
function buildMenu() {
  const go = (label, view, key) => ({ label, accelerator: 'Ctrl+' + key, click: () => { showWindow(); command('nav', view); } });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Datei', submenu: [
      { label: 'Sicherung exportieren …', accelerator: 'Ctrl+E', click: () => command('export') },
      { label: 'Sicherung importieren …', accelerator: 'Ctrl+O', click: () => command('import') },
      go('Einstellungen', 'settings', ','),
      { label: 'Fenster schließen', accelerator: 'Ctrl+W', click: () => win.close() },
      { label: 'DayFlow beenden', accelerator: 'Ctrl+Q', click: () => app.quit() }
    ] },
    { role: 'editMenu', label: 'Bearbeiten' },
    { label: 'Ansicht', submenu: [
      go('Heute', 'today', '1'), go('Stundenplan', 'week', '2'), go('Ernährung', 'food', '3'), go('Körper', 'body', '4'), go('Erfolge', 'progress', '5'),
      { label: 'Stundenplan aktualisieren', accelerator: 'Ctrl+R', click: () => command('refresh') },
      { label: 'Vollbild', accelerator: 'F11', click: () => win.setFullScreen(!win.isFullScreen()) }
    ] }
  ]));
}

/* ---------- Infobereich und Mitteilungen ---------- */
function updateTray(title, items, visible) {
  if (!visible) { if (tray) { tray.destroy(); tray = null; } return; }
  if (!tray) {
    tray = new Tray(nativeImage.createFromPath(ICON));
    tray.on('click', showWindow);
  }
  tray.setToolTip(lib.tooltip(title));
  tray.setContextMenu(Menu.buildFromTemplate([
    ...items.map((label, i) => ({ label: String(label).replace(/&/g, '&&'), enabled: i > 0, click: showWindow })),
    ...(items.length ? [{ type: 'separator' }] : []),
    { label: 'DayFlow öffnen', click: showWindow },
    { label: 'Stundenplan aktualisieren', click: () => command('refresh') },
    { type: 'separator' },
    { label: 'DayFlow beenden', click: () => app.quit() }
  ]));
}
const shown = new Set(); // Mitteilungen festhalten, sonst räumt JavaScript sie samt Klick-Ereignis weg
function notify(title, body) {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title, body, icon: path.join(WEB, 'assets', 'icon-256.png') });
  shown.add(n);
  n.on('click', () => { shown.delete(n); showWindow(); });
  n.on('close', () => shown.delete(n));
  n.show();
}
function checkReminders() {
  const r = lib.due(reminders, Date.now());
  reminders = r.rest;
  r.due.forEach(x => notify(String(x.title || 'DayFlow'), String(x.body || '')));
}

/* ---------- Befehle der Oberfläche (web/js/native.js) ---------- */
/** Kalenderdatei laden: nur http(s), höchstens 20 Sekunden, ohne Zwischenspeicher. */
async function fetchText(url) {
  if (!lib.isWeb(url)) throw new Error('Ungültige Adresse.');
  let res, bytes;
  try {
    res = await net.fetch(url, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'DayFlow/1.1 (Windows)' } });
    bytes = await res.arrayBuffer();
  } catch (e) { throw new Error(lib.netMessage(e)); }
  if (!res.ok) throw new Error('Server antwortet mit ' + res.status);
  return lib.decodeText(bytes);
}
const COMMANDS = {
  ready: () => true,
  fetch: d => fetchText(d.url),
  backup: d => { if (typeof d.text !== 'string' || !d.text) return false; lib.writeBackup(BACKUPS, d.text); return true; },
  restore: () => lib.readBackup(BACKUPS),
  status: d => { updateTray(String(d.title || ''), Array.isArray(d.items) ? d.items : [], d.visible !== false); return true; },
  schedule: d => { reminders = lib.plan(d.list, Date.now()); return true; },
  theme: d => {
    const light = d.mode === 'light';
    nativeTheme.themeSource = light ? 'light' : 'dark';
    if (/^#[0-9a-f]{3,8}$/i.test(d.bg || '')) win.setBackgroundColor(d.bg);
    win.setTitleBarOverlay({ color: '#00000000', symbolColor: light ? '#1b2220' : '#f2f5f3', height: BAR });
    return true;
  },
  open: d => { if (lib.isExternal(d.url)) shell.openExternal(d.url); return true; },
  saveFile: async d => {
    const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), path.basename(String(d.name || 'DayFlow.json'))), filters: [{ name: 'DayFlow-Sicherung', extensions: ['json'] }] });
    if (r.canceled || !r.filePath) return false;
    fs.writeFileSync(r.filePath, String(d.text || ''), 'utf8');
    return true;
  },
  revealBackups: async () => { fs.mkdirSync(BACKUPS, { recursive: true }); await shell.openPath(BACKUPS); return true; },
  info: () => ({ version: app.getVersion(), windows: process.getSystemVersion() })
};
ipcMain.handle('native', async (event, cmd, data) => {
  if (!event.senderFrame || !lib.isOwn(event.senderFrame.url)) return { error: 'Nicht erlaubt.' };
  if (!Object.hasOwn(COMMANDS, cmd)) return { error: 'Unbekannter Befehl: ' + cmd };
  try { return { result: await COMMANDS[cmd](data || {}) }; } catch (e) { return { error: e.message }; }
});

/* ---------- Start und Ende ---------- */
if (!app.requestSingleInstanceLock()) {
  app.quit(); // DayFlow läuft schon: das vorhandene Fenster zeigen (second-instance)
} else {
  app.on('second-instance', showWindow);
  app.whenReady().then(() => {
    protocol.handle('dayflow', async req => {
      const file = lib.isOwn(req.url) && lib.resolveFile(WEB, req.url);
      try {
        return new Response(await fs.promises.readFile(file), { headers: { 'Content-Type': lib.mimeType(file), 'Cache-Control': 'no-cache' } });
      } catch (e) { return new Response('Nicht gefunden', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }); }
    });
    // Kamera für den Barcode-Scan in FoodFlow und Kopieren – sonst nichts, und nur für die eigenen Seiten
    const allowed = ['media', 'clipboard-sanitized-write', 'fullscreen'];
    session.defaultSession.setPermissionRequestHandler((wc, permission, done, d) => done(allowed.includes(permission) && lib.isOwn(d.requestingUrl)));
    session.defaultSession.setPermissionCheckHandler((wc, permission, origin) => allowed.includes(permission) && lib.isOwn(origin));
    buildMenu();
    createWindow();
    setInterval(checkReminders, 10000);
  });
  // Vor dem Beenden den aktuellen Stand sichern (die Oberfläche liefert ihn als JSON).
  app.on('before-quit', e => {
    if (quitting || !win || win.isDestroyed()) return;
    e.preventDefault();
    quitting = true;
    rememberWindow();
    const flush = win.webContents.executeJavaScript('window.DF && DF.app ? DF.app.flushBackup() : null').then(text => { if (text) lib.writeBackup(BACKUPS, text); });
    Promise.race([flush, new Promise(r => setTimeout(r, 2500))]).catch(() => {}).finally(() => { if (tray) tray.destroy(); app.exit(0); });
  });
  app.on('window-all-closed', () => app.quit());
}
