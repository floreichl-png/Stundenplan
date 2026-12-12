/* DayFlow · eigener Zustand (Schlüssel `dayflow-v1`). Prüft und repariert alles beim Laden,
   damit eine beschädigte oder alte Sicherung die App nie blockiert. Ohne DOM, testbar. */
(function (root) {
'use strict';

const KEY = 'dayflow-v1';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;
const ics = () => (root.DF && root.DF.ics) || (typeof require === 'function' ? require('./ics.js') : null);

function defaults() {
  return {
    version: 1,
    onboarded: false,
    foodDemo: false,
    profile: { name: '' },
    timetable: { url: '', examsUrl: '', demo: false },
    prefs: { game: true, menubar: true, remind: false, remindMin: 5, skin: 'original', mode: 'dark' },
    game: { checkins: {}, study: {}, latch: {}, badges: {}, seenLevel: 1 }
  };
}
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
function cleanUrl(v) {
  const u = ics().toHttps(str(v, 2000));
  return /^https?:\/\/[^\s]+$/i.test(u) ? u : '';
}

function migrate(v) {
  const d = defaults();
  if (!isObj(v)) return d;
  d.onboarded = v.onboarded === true;
  d.foodDemo = v.foodDemo === true;
  if (isObj(v.profile)) d.profile.name = str(v.profile.name, 40).trim();
  if (isObj(v.timetable)) {
    d.timetable.url = cleanUrl(v.timetable.url);
    d.timetable.examsUrl = cleanUrl(v.timetable.examsUrl);
    d.timetable.demo = v.timetable.demo === true;
  }
  if (isObj(v.prefs)) {
    const p = v.prefs;
    for (const k of ['game', 'menubar', 'remind']) if (typeof p[k] === 'boolean') d.prefs[k] = p[k];
    if (Number.isFinite(Number(p.remindMin))) d.prefs.remindMin = Math.min(60, Math.max(1, Math.round(Number(p.remindMin))));
    if (['original', 'coast', 'berry'].includes(p.skin)) d.prefs.skin = p.skin;
    if (['dark', 'light'].includes(p.mode)) d.prefs.mode = p.mode;
  }
  if (isObj(v.game)) {
    const g = v.game;
    if (isObj(g.checkins)) for (const [k, t] of Object.entries(g.checkins)) if (DATE_RE.test(k) && TIME_RE.test(t)) d.game.checkins[k] = t;
    if (isObj(g.study)) for (const [k, t] of Object.entries(g.study)) if (DATE_RE.test(k) && t === true) d.game.study[k] = true;
    if (isObj(g.latch)) for (const [k, t] of Object.entries(g.latch)) if (DATE_RE.test(k) && isObj(t) && t.plan === true) d.game.latch[k] = { plan: true };
    if (isObj(g.badges)) for (const [k, t] of Object.entries(g.badges)) if (/^[a-z0-9]{2,20}$/.test(k) && DATE_RE.test(t)) d.game.badges[k] = t;
    if (Number.isInteger(g.seenLevel) && g.seenLevel >= 1 && g.seenLevel < 1000) d.game.seenLevel = g.seenLevel;
  }
  return d;
}

function load(storage) {
  try { const t = storage.getItem(KEY); return t ? migrate(JSON.parse(t)) : defaults(); } catch (e) { return defaults(); }
}
function save(storage, state) {
  try { storage.setItem(KEY, JSON.stringify(state)); return true; } catch (e) { return false; }
}

const api = { KEY, defaults, migrate, load, save };
root.DF = root.DF || {};
root.DF.store = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
