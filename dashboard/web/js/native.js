/* DayFlow · Brücke zur Mac-Hülle (Swift). Im Browser gibt es für alles einen Ersatz,
   damit die Oberfläche auch ohne Mac-App läuft und testbar bleibt.
   Protokoll: postMessage({ id, cmd, data }) → Swift antwortet mit DF.native._reply(id, ergebnis, fehler). */
(function (root) {
'use strict';

const handler = root.webkit && root.webkit.messageHandlers && root.webkit.messageHandlers.native;
const pending = new Map();
let seq = 0;

function call(cmd, data) {
  if (!handler) return Promise.reject(new Error('Nur in der Mac-App verfügbar.'));
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    try { handler.postMessage({ id, cmd, data: data === undefined ? null : data }); }
    catch (e) { pending.delete(id); reject(e); }
  });
}
/** Wird von Swift aufgerufen. */
function _reply(id, result, error) {
  const p = pending.get(id);
  if (!p) return;
  pending.delete(id);
  if (error) p.reject(new Error(String(error))); else p.resolve(result);
}
/** Ohne Antwort senden (Menüleiste, Design …); Fehler sind hier egal. */
function send(cmd, data) { if (handler) call(cmd, data).catch(() => {}); }

/** Kalenderdatei laden. In der App ohne CORS über Swift, im Browser per fetch. */
async function fetchText(url) {
  if (handler) return call('fetch', { url });
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error('Server antwortet mit ' + res.status);
  return res.text();
}

function open(url) {
  if (handler) return send('open', { url });
  root.open(url, '_blank', 'noopener');
}

/** Datei speichern: in der App mit Sichern-Dialog, im Browser als Download. */
function saveFile(name, text) {
  if (handler) return call('saveFile', { name, text });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return Promise.resolve(true);
}

root.DF = root.DF || {};
root.DF.native = {
  has: !!handler, call, send, _reply, fetchText, open, saveFile,
  backup: text => (handler ? call('backup', { text }) : Promise.resolve(false)),
  restore: () => (handler ? call('restore') : Promise.resolve(null)),
  status: (title, items, visible = true) => send('status', { title, items, visible: !!visible }),
  schedule: list => send('schedule', { list }),
  theme: (mode, bg) => send('theme', { mode, bg }),
  revealBackups: () => send('revealBackups'),
  info: () => (handler ? call('info') : Promise.resolve(null))
};
})(typeof window !== 'undefined' ? window : globalThis);
