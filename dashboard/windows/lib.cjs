// DayFlow für Windows – Teile ohne Electron, damit sie sich einzeln testen lassen
// (dashboard/tests/windows.cjs): Dateipfade, Sicherungen, Serverantworten, fällige Erinnerungen.
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.md': 'text/plain; charset=utf-8', '.wasm': 'application/wasm'
};
const mimeType = file => TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';

/** Adresse dayflow://localhost/… → Datei unterhalb von root, sonst null. */
function resolveFile(root, address) {
  let name;
  try { name = decodeURIComponent(new URL(address).pathname); } catch (e) { return null; }
  const file = path.resolve(root, '.' + (name === '' || name === '/' ? '/index.html' : name));
  return file.startsWith(path.resolve(root) + path.sep) ? file : null;
}

const hasScheme = (address, schemes) => {
  try { return schemes.includes(new URL(address).protocol); } catch (e) { return false; }
};
const isWeb = address => hasScheme(address, ['http:', 'https:']);
const isExternal = address => hasScheme(address, ['http:', 'https:', 'mailto:']);
const isOwn = address => { try { const u = new URL(address); return u.protocol === 'dayflow:' && u.host === 'localhost'; } catch (e) { return false; } };

/** Bytes → Text: UTF-8, sonst Latin-1 (wie in der Mac-App). */
function decodeText(bytes) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch (e) { return Buffer.from(bytes).toString('latin1'); }
}

/** Technische Netzwerkmeldung → verständlicher Satz. */
function netMessage(error) {
  const text = String((error && error.message) || error);
  if ((error && error.name) === 'TimeoutError' || /TIMED_OUT/.test(text)) return 'Der Server antwortet nicht (Zeitüberschreitung).';
  if (/INTERNET_DISCONNECTED|NETWORK_CHANGED|NAME_NOT_RESOLVED|ADDRESS_UNREACHABLE/.test(text)) return 'Keine Verbindung. Bist du mit dem Internet verbunden?';
  if (/CONNECTION/.test(text)) return 'Der Server ist nicht erreichbar.';
  if (/CERT|SSL/.test(text)) return 'Die sichere Verbindung zum Server ist fehlgeschlagen.';
  return text;
}

/* ---------- Sicherungen: aktuell.json und ein Stand pro Tag (die letzten 14 bleiben) ---------- */
function writeAtomic(file, text) {
  const temp = file + '.neu';
  fs.writeFileSync(temp, text, 'utf8');
  fs.renameSync(temp, file);
}
function writeBackup(dir, text, now = new Date()) {
  fs.mkdirSync(dir, { recursive: true });
  const current = path.join(dir, 'aktuell.json');
  // Schutz: Wird der Stand plötzlich viel kleiner, bleibt der bisherige als eigene Datei erhalten.
  let size = 0;
  try { size = fs.statSync(current).size; } catch (e) { /* noch keine Sicherung */ }
  if (size > 4096 && Buffer.byteLength(text) * 3 < size) fs.copyFileSync(current, path.join(dir, `vorher-${Math.floor(now / 1000)}.json`));
  writeAtomic(current, text);
  const pad = n => String(n).padStart(2, '0');
  writeAtomic(path.join(dir, `DayFlow-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`), text);
  const daily = fs.readdirSync(dir).filter(n => /^DayFlow-.*\.json$/.test(n)).sort();
  for (const name of daily.slice(0, -14)) fs.rmSync(path.join(dir, name), { force: true });
}
function readBackup(dir) {
  try { return fs.readFileSync(path.join(dir, 'aktuell.json'), 'utf8'); } catch (e) { return null; }
}

/* ---------- Erinnerungen ---------- */
const LATE_MS = 5 * 60000;
/** Zukünftige Einträge aus der Liste der Oberfläche übernehmen. */
const plan = (list, now) => (Array.isArray(list) ? list : []).filter(r => r && typeof r.id === 'string' && Number.isFinite(r.at) && r.at > now);
/** → { due: jetzt zeigen, rest: später }. Was im Ruhezustand verpasst wurde, entfällt nach fünf Minuten. */
function due(list, now) {
  return { due: list.filter(r => r.at <= now && now - r.at < LATE_MS), rest: list.filter(r => r.at > now) };
}

/** Text für den Infobereich (Windows zeigt höchstens 127 Zeichen). */
const tooltip = title => ('DayFlow' + (title ? '\n' + title : '')).slice(0, 127);

module.exports = { mimeType, resolveFile, isWeb, isExternal, isOwn, decodeText, netMessage, writeBackup, readBackup, plan, due, tooltip };
