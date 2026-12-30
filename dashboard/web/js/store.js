/* DayFlow · eigener Zustand (Schlüssel `dayflow-v1`). Prüft und repariert alles beim Laden,
   damit eine beschädigte oder alte Sicherung die App nie blockiert. Ohne DOM, testbar. */
(function (root) {
'use strict';

const KEY = 'dayflow-v1';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;
const req = n => (root.DF && root.DF[n[0]]) || (typeof require === 'function' ? require('./' + n[1] + '.js') : null);
const layout = () => req(['layout', 'layout']), info = () => req(['bodyInfo', 'body-info']);
const ics = () => (root.DF && root.DF.ics) || (typeof require === 'function' ? require('./ics.js') : null);

function defaults() {
  return {
    version: 1,
    onboarded: false,
    foodDemo: false,
    profile: { name: '' },
    timetable: { url: '', examsUrl: '', demo: false },
    prefs: { game: true, menubar: true, remind: false, remindMin: 5, skin: 'original', mode: 'dark' },
    game: { checkins: {}, study: {}, latch: {}, badges: {}, seenLevel: 1 },
    home: { widgets: layout().fromTemplate('standard'), data: {} },
    body: { log: {}, done: {} },
    tools: { todos: [], water: {}, waterGoal: 8, sleep: {}, timer: null }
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
  if (isObj(v.home)) {
    d.home.widgets = layout().clean(v.home.widgets);
    if (isObj(v.home.data)) for (const [k, t] of Object.entries(v.home.data).slice(0, 60)) {
      if (!/^(note|count)-\d{1,3}$/.test(k) || !isObj(t)) continue;
      if (k[0] === 'n') { if (typeof t.text === 'string') d.home.data[k] = { text: t.text.slice(0, 5000) }; }
      else d.home.data[k] = { title: str(t.title, 60), date: DATE_RE.test(t.date) ? t.date : '' };
    }
  }
  if (isObj(v.body)) {
    const groups = info().GROUPS;
    for (const [k, day] of recent(v.body.log)) {
      if (!isObj(day)) continue;
      const out = {};
      for (const [g, p] of Object.entries(day)) {
        if (!Object.prototype.hasOwnProperty.call(groups, g) || !isObj(p)) continue;
        const e = {}; for (const side of ['l', 'r']) if ([1, 2, 3].includes(p[side])) e[side] = p[side];
        if (e.l || e.r) out[g] = e;
      }
      if (Object.keys(out).length) d.body.log[k] = out;
    }
    for (const [k, list] of recent(v.body.done)) if (Array.isArray(list)) d.body.done[k] = [...new Set(list.filter(x => /^[a-z-]{2,40}$/.test(x)))].slice(0, 20);
  }
  if (isObj(v.tools)) {
    const t = v.tools;
    if (Array.isArray(t.todos)) d.tools.todos = t.todos.filter(x => isObj(x) && typeof x.text === 'string' && x.text.trim()).slice(0, 100).map((x, i) => ({ id: i + 1, text: x.text.slice(0, 200), done: DATE_RE.test(x.done) ? x.done : '' }));
    for (const [k, n] of recent(t.water)) if (Number.isInteger(n) && n > 0 && n <= 40) d.tools.water[k] = n;
    if (Number.isInteger(t.waterGoal) && t.waterGoal >= 4 && t.waterGoal <= 20) d.tools.waterGoal = t.waterGoal;
    for (const [k, h] of recent(t.sleep)) if (Number.isFinite(h) && h > 0 && h <= 16) d.tools.sleep[k] = Math.round(h * 4) / 4;
    if (isObj(t.timer) && ['focus', 'pause'].includes(t.timer.mode) && Number.isFinite(t.timer.total) && t.timer.total > 0 && t.timer.total <= 7200) {
      d.tools.timer = { mode: t.timer.mode, total: Math.round(t.timer.total), end: Number.isFinite(t.timer.end) ? t.timer.end : 0, left: Number.isFinite(t.timer.left) ? Math.max(0, Math.min(7200, t.timer.left)) : 0 };
    }
  }
  return d;
}
/** Tagesdaten: gültige Datumsschlüssel, nur die letzten 400 Einträge. */
function recent(v) { return isObj(v) ? Object.entries(v).filter(([k]) => DATE_RE.test(k)).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-400) : []; }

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
