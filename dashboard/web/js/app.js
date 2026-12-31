/* DayFlow · Ablauf: Zustand, Stundenplan laden, FoodFlow einbetten, Spielstand, Ereignisse, Mac-Brücke. */
(function (root) {
'use strict';
const DF = root.DF, FF = root.FF;
const { esc, toast, fly, modal, closeModal, modalOpen, confetti, tip, untip, pad } = DF.ui;

const VERSION = '1.1';
const FOODFLOW_VERSION = '9.7';
const CACHE_KEY = 'dayflow-cache';
const STALE_MS = 10 * 60e3, REFRESH_MS = 30 * 60e3;
const params = new URLSearchParams(location.search);
const DEMO_PARAM = params.has('demo');      // ?demo=1 → Beispieldaten in frischem Speicher (Tests, Screenshots)
const NOW_PARAM = params.get('now');        // ?now=2026-12-14T09:50 → feste Uhrzeit (Tests, Screenshots)
const FIXED_NOW = NOW_PARAM && !isNaN(new Date(NOW_PARAM)) ? new Date(NOW_PARAM) : null;
const EMBED_CSS = '.sidebar,.bottom-nav,.topbar,.skip{display:none!important}main{margin-left:0!important;padding:16px 32px 64px!important}';

let LS;
try { LS = root.localStorage; LS.getItem('dayflow-v1'); } catch (e) { LS = memoryStorage(); }
function memoryStorage() { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; }

const S = {
  df: null, view: 'today', T: null, feed: { mode: 'none', status: 'none', updated: null, error: '' },
  food: null, fday: null, g: null, ttPick: null, weekStart: null, foodTab: 'plan',
  frame: null, frameReady: false, pendingFood: null, loading: false, onbStep: 0, day: '', minute: '', confirm: null
};
const errors = [];
root.addEventListener('error', e => { if (!/^ResizeObserver loop/.test(e.message)) errors.push(String(e.message || e)); }); // harmloser Hinweis des Browsers, kein Fehler
root.addEventListener('unhandledrejection', e => errors.push(String((e.reason && e.reason.message) || e.reason)));

const now = () => (FIXED_NOW ? new Date(FIXED_NOW) : new Date());
const today = () => DF.tt.dateKey(now());

/* ---------- Speichern & Sicherung ---------- */
let backupTimer = null;
function rawFood() { try { const t = LS.getItem(DF.food.KEY); return t ? JSON.parse(t) : null; } catch (e) { return null; } }
function backupText() { return JSON.stringify(DF.backup.make(S.df, rawFood(), new Date())); }
function scheduleBackup() {
  if (!DF.native.has || DEMO_PARAM) return;
  clearTimeout(backupTimer);
  backupTimer = setTimeout(() => DF.native.backup(backupText()).catch(() => {}), 2500);
}
function saveDf() { DF.store.save(LS, S.df); scheduleBackup(); }
async function maybeRestore() {
  if (!DF.native.has || DEMO_PARAM || !DF.backup.isEmpty(LS)) return false;
  try {
    const text = await DF.native.restore();
    if (!text) return false;
    const p = DF.backup.parse(text, FF);
    if (!p.ok || !DF.backup.apply(LS, p).ok) return false;
    setTimeout(() => toast('Daten aus der automatischen Sicherung wiederhergestellt', { icon: 'check', ms: 5000 }), 600);
    return true;
  } catch (e) { return false; }
}

/* ---------- Design ---------- */
function theme() { return DF.food.theme(LS, S.df.prefs); }
function applyTheme() {
  const t = theme(), r = document.documentElement;
  r.dataset.skin = t.skin; r.dataset.mode = t.mode;
  DF.native.theme(t.mode, getComputedStyle(r).getPropertyValue('--bg').trim());
}
function setTheme(skin, mode) {
  S.df.prefs.skin = skin; S.df.prefs.mode = mode; saveDf();
  if (DF.food.setTheme(LS, skin, mode)) foodWritten();
  applyTheme(); render();
}

/* ---------- Stundenplan ---------- */
function loadCache() { try { const c = JSON.parse(LS.getItem(CACHE_KEY) || 'null'); return c && typeof c === 'object' ? c : null; } catch (e) { return null; } }
function buildFrom(lessonsText, examsText) {
  const lc = DF.ics.parse(lessonsText || '');
  if (!lc.valid) return null;
  const ec = examsText ? DF.ics.parse(examsText) : null;
  return DF.tt.build(lc, ec && ec.valid ? ec : null);
}
function initFeed() {
  const t = S.df.timetable;
  if (t.demo) {
    const d = DF.demo.ics(now());
    S.T = buildFrom(d.lessons, d.exams);
    S.feed = { mode: 'demo', status: 'ok', updated: Date.now(), error: '' };
    return;
  }
  if (!t.url) { S.T = null; S.feed = { mode: 'none', status: 'none', updated: null, error: '' }; return; }
  const c = loadCache();
  if (c && c.url === t.url && c.lessons) {
    S.T = buildFrom(c.lessons, c.exams);
    S.feed = { mode: 'live', status: S.T ? 'ok' : 'error', updated: c.updated || null, error: S.T ? '' : 'Gespeicherter Stand unlesbar.' };
  } else {
    S.T = null; S.feed = { mode: 'live', status: 'loading', updated: null, error: '' };
  }
}
function friendlyError(e) {
  const m = String((e && e.message) || e || '');
  if (/404/.test(m)) return 'Adresse nicht gefunden (404). Stimmt die Kalender-Adresse?';
  if (/40[13]/.test(m)) return 'Zugriff verweigert. Stimmt die Kalender-Adresse?';
  if (/failed to fetch|network|offline|internet|load failed|nicht verbunden|timed out|zeitüberschreitung/i.test(m)) return 'Keine Verbindung – der letzte Stand bleibt sichtbar.';
  return m || 'Unbekannter Fehler beim Laden.';
}
async function refresh(manual) {
  const t = S.df.timetable;
  if (t.demo) { initFeed(); recompute(); render(); afterTimetable(); return true; }
  if (!t.url || S.loading) return false;
  S.loading = true;
  const hadData = !!S.T;
  S.feed = { ...S.feed, mode: 'live', status: 'loading' };
  renderStatus();
  const examsUrl = t.examsUrl || DF.ics.examsUrl(t.url);
  let ok = false;
  try {
    const [lt, et] = await Promise.all([DF.native.fetchText(t.url), examsUrl ? DF.native.fetchText(examsUrl).catch(() => null) : Promise.resolve(null)]);
    const T = buildFrom(lt, et);
    if (!T) throw new Error('Unter der Adresse liegt kein Kalender (keine ICS-Datei).');
    const updated = Date.now();
    S.T = T; S.feed = { mode: 'live', status: 'ok', updated, error: '' };
    try { const c = JSON.stringify({ url: t.url, lessons: lt, exams: et, updated }); if (c.length < 3e6) LS.setItem(CACHE_KEY, c); } catch (e) { /* Speicher voll: dann eben ohne Offline-Stand */ }
    if (manual) toast('Stundenplan aktualisiert', { icon: 'check' });
    ok = true;
  } catch (e) {
    const msg = friendlyError(e);
    S.feed = { mode: 'live', status: hadData ? 'stale' : 'error', updated: S.feed.updated, error: msg };
    if (manual) toast(msg, { icon: 'info', ms: 5000 });
  } finally { S.loading = false; }
  recompute(); render({ passive: !manual }); afterTimetable();
  return ok;
}

/* ---------- FoodFlow ---------- */
function readFood() {
  S.food = DF.food.read(LS, FF);
  S.fday = S.food ? DF.food.day(S.food, FF, today()) : null;
}
/** Nach jedem Schreiben in foodflow-v2: neu lesen und FoodFlow im iframe neu laden (sonst überschreibt es den Stand). */
function foodWritten() {
  readFood();
  if (S.frame) {
    if (S.frameReady) S.pendingFood = S.pendingFood || { tab: S.foodTab };
    S.frameReady = false;
    try { S.frame.contentWindow.location.reload(); } catch (e) { S.frame.src = 'foodflow/index.html'; }
  }
  scheduleBackup();
}
function ensureFrame() {
  if (S.frame) return;
  const f = document.createElement('iframe');
  f.title = 'FoodFlow';
  f.setAttribute('allow', 'camera; clipboard-write');
  f.addEventListener('load', onFrameLoad);
  f.src = 'foodflow/index.html';
  document.getElementById('foodFrame').append(f);
  S.frame = f;
}
function onFrameLoad() {
  let w, d;
  try { w = S.frame.contentWindow; d = S.frame.contentDocument; } catch (e) { return; }
  if (!d || !w || !w.FoodFlow) return;
  const st = d.createElement('style'); st.textContent = EMBED_CSS; d.head.append(st);
  d.addEventListener('click', () => setTimeout(syncFoodTab, 0), true);
  d.addEventListener('keydown', onKey);
  S.frameReady = true;
  const p = S.pendingFood; S.pendingFood = null;
  if (p) openFoodTab(p.tab, p.day); else syncFoodTab();
}
function syncFoodTab() {
  try {
    const t = S.frame.contentWindow.FoodFlow.ui.tab;
    if (t !== S.foodTab) { S.foodTab = t; renderFoodHead(); }
  } catch (e) { /* noch nicht geladen */ }
}
function openFoodTab(tab, day) {
  if (!S.frameReady) { S.pendingFood = { tab, day }; ensureFrame(); return; }
  const w = S.frame.contentWindow, d = S.frame.contentDocument, ui = w.FoodFlow.ui;
  if (tab === 'plan' && day) {
    ui.tab = 'plan'; ui.plan = 'day'; ui.cal = false; ui.day = day; ui.week = w.FF.mondayOf(day);
    w.FoodFlow.render();
  } else {
    const btn = tab === 'settings' ? d.querySelector('.avatar-btn[data-tab="settings"]') : d.querySelector(`.side-nav [data-tab="${tab}"]`);
    if (btn) btn.click(); else { ui.tab = tab; w.FoodFlow.render(); }
  }
  try { w.scrollTo(0, 0); } catch (e) { /* egal */ }
  syncFoodTab();
}
function openFood(tab, day) {
  closeModal();
  go('food');
  openFoodTab(tab || S.foodTab || 'plan', day);
}

/* ---------- Spielstand ---------- */
function evaluate(opts = {}) {
  const prev = S.g;
  const g = DF.game.evaluate({ FF, food: S.food, df: S.df, tt: S.T, today: today(), now: now() });
  S.g = g;
  let changed = false;
  for (const [k, v] of Object.entries(g.latch)) if (!S.df.game.latch[k]) { S.df.game.latch[k] = v; changed = true; }
  const loud = !opts.quiet && S.df.prefs.game && S.df.onboarded && !DEMO_PARAM;
  if (g.newBadges.length) {
    for (const b of g.newBadges) S.df.game.badges[b.id] = b.date;
    changed = true;
    if (loud) {
      const titles = g.newBadges.map(b => (DF.game.BADGES.find(x => x.id === b.id) || {}).title).filter(Boolean);
      toast(titles.length === 1 ? `Neues Abzeichen: ${titles[0]}` : `${titles.length} neue Abzeichen: ${titles.join(', ')}`, { icon: 'trophy', ms: 5200 });
    }
  }
  if (g.level.level > S.df.game.seenLevel) {
    S.df.game.seenLevel = g.level.level; changed = true;
    if (loud) {
      if (modalOpen()) toast(`Level ${g.level.level} erreicht: ${g.level.name}`, { icon: 'sparkle', ms: 5000 });
      else { modal(DF.views.levelUp(g.level), { label: 'Level erreicht' }); }
      confetti();
    }
  } else if (loud && g.newBadges.length) confetti();
  if (changed) saveDf();
  return { prev, g };
}
function recompute() { readFood(); evaluate(); }

/* ---------- Menüleiste/Infobereich und Erinnerungen ---------- */
function updateMenubar() {
  if (!DF.native.has) return;
  const visible = S.df.prefs.menubar && !!S.T;
  if (!visible) { DF.native.status('', [], false); return; }
  const focus = DF.glance.focusDay(S.T, now());
  const items = DF.views.dayItems(S.T, focus.key).slice(0, 10).map(it => {
    if (it.type === 'exam') return `${DF.ui.time(it.start)}  📝 ${it.x.subject}${it.x.cancelled ? ' (abgesagt)' : ''}`;
    const l = it.l, mark = l.kind === 'cancelled' ? '✕ ' : l.kind === 'changed' ? '⇄ ' : '';
    return `${DF.ui.time(l.start)}  ${mark}${l.subject}${l.room ? ' · ' + l.room : ''}${l.kind === 'cancelled' ? ' (Entfall)' : ''}`;
  });
  DF.native.status(DF.glance.menubar(S.T, now()), [focus.label + ':', ...items], true);
}
function scheduleReminders() {
  if (!DF.native.has) return;
  DF.native.schedule(S.df.prefs.remind && S.T ? DF.glance.reminders(S.T, now(), S.df.prefs.remindMin, 36) : []);
}
function afterTimetable() { updateMenubar(); scheduleReminders(); }

/* ---------- Darstellung ---------- */
function ctx() {
  return {
    now: now(), today: today(), df: S.df, T: S.T, feed: S.feed, food: S.food, fday: S.fday, g: S.g,
    game: S.df.prefs.game, native: DF.native.has, windows: DF.native.windows, view: S.view, ttPick: S.ttPick, weekStart: S.weekStart,
    foodTab: S.foodTab, theme: theme(), version: VERSION, foodflowVersion: FOODFLOW_VERSION
  };
}
function focusKey(el) {
  if (!el || !el.dataset || !el.dataset.action) return null;
  const d = el.dataset;
  return `[data-action="${d.action}"]` + ['id', 'k', 'key', 'view', 'v', 'n', 'group', 'part', 'side'].filter(a => d[a] != null).map(a => `[data-${a}="${CSS.escape(d[a])}"]`).join('');
}
function renderChrome(c) {
  document.getElementById('nav').innerHTML = DF.views.nav(c);
  document.getElementById('sideFoot').innerHTML = DF.views.sideFoot(c);
}
function renderFoodHead(c) { document.getElementById('foodHead').innerHTML = DF.views.foodHead(c || ctx()); }
function renderStatus() {
  const c = ctx();
  document.querySelectorAll('.status').forEach(el => { const t = document.createElement('div'); t.innerHTML = DF.views.feedStatus(c); if (t.firstElementChild) el.replaceWith(t.firstElementChild); });
}
/** opts.passive: Neuzeichnen ohne Nutzeraktion (Uhr, Speicher-Ereignis) – Formulare werden dabei nicht angefasst. */
function render(opts = {}) {
  const c = ctx(), view = document.getElementById('view'), food = document.getElementById('food'), body = document.getElementById('body');
  renderChrome(c);
  DF.bodyView.ctx(c);
  body.hidden = S.view !== 'body';
  if (S.view === 'body') { view.hidden = food.hidden = true; DF.bodyView.render(c, BODY); return; }
  if (S.view === 'food') { view.hidden = true; food.hidden = false; renderFoodHead(c); ensureFrame(); return; }
  food.hidden = true; view.hidden = false;
  if (opts.passive && S.view === 'settings') return;
  if (S.view === 'today') { DF.home.render(view, c, HOME); return; }
  const active = view.contains(document.activeElement) ? focusKey(document.activeElement) : null;
  const scroll = view.scrollTop;
  view.innerHTML = S.view === 'week' ? DF.views.week(c) : S.view === 'progress' ? DF.views.progress(c) : DF.views.settings(c);
  view.scrollTop = scroll;
  if (active) { const el = view.querySelector(active); if (el) el.focus({ preventScroll: true }); }
  const heat = view.querySelector('.heat-wrap');
  if (heat) heat.scrollLeft = heat.scrollWidth;
}
const HOME = { save: () => saveDf(), onLayout: () => { const slot = document.querySelector('#view [data-holo-slot]'); if (slot && S.view === 'today') DF.bodyView.place(slot, true); } };
const BODY = { save: () => { saveDf(); }, render: () => render(), go: () => { closeModal(); go('body'); render(); } };
function go(v) {
  if (v === 'progress' && !S.df.prefs.game) v = 'today';
  if (!['today', 'week', 'food', 'body', 'progress', 'settings'].includes(v)) v = 'today';
  const changed = v !== S.view;
  S.view = v;
  if (changed && DF.home.editing) DF.home.setEditing(false);
  if (changed) document.getElementById('view').scrollTop = 0;
  untip();
  render();
  if (changed && v !== 'food' && v !== 'body') document.getElementById('view').focus({ preventScroll: true });
}

/* ---------- Dialoge ---------- */
function confirmDialog(title, text, okLabel) {
  return new Promise(resolve => {
    S.confirm = resolve;
    modal(`<h2>${esc(title)}</h2><p class="sub">${esc(text)}</p><div class="modal-actions"><button type="button" class="btn ghost" data-action="confirm-no">Abbrechen</button><button type="button" class="btn" data-action="confirm-yes">${esc(okLabel)}</button></div>`,
      { label: title, onClose: () => resolve(false) });
  });
}
function showOnboarding(step) {
  S.onbStep = step;
  modal(DF.views.onboarding(ctx(), step), { cls: 'onb', label: 'Einführung in DayFlow' });
}
function finishOnboarding() {
  S.df.onboarded = true; S.onbStep = 0; saveDf();
  closeModal();
  checkin(); evaluate({ quiet: true }); render();
}
function pickFile(cb) {
  const input = document.getElementById('filePick');
  input.value = '';
  input.onchange = () => {
    const f = input.files && input.files[0];
    if (!f) return;
    if (f.size > 30e6) { toast('Die Datei ist zu groß für eine Sicherung.', { icon: 'info' }); return; }
    f.text().then(cb, () => toast('Die Datei konnte nicht gelesen werden.', { icon: 'info' }));
  };
  input.click();
}
async function safetyBackup() { if (DF.native.has && !DEMO_PARAM) { try { await DF.native.backup(backupText()); } catch (e) { /* weiter */ } } }

async function importFood(text) {
  const p = DF.backup.parse(text, FF);
  if (!p.ok) { toast(p.message, { icon: 'info', ms: 6500 }); return; }
  if (!p.foodflow) { toast('In dieser Datei sind keine FoodFlow-Daten.', { icon: 'info' }); return; }
  const inOnb = S.onbStep > 0;
  if (S.food && !S.df.foodDemo && !(await confirmDialog('FoodFlow-Daten ersetzen?', 'Die vorhandenen FoodFlow-Daten auf diesem Gerät werden durch die Sicherung ersetzt.', 'Ersetzen'))) return;
  await safetyBackup();
  const r = DF.backup.apply(LS, { ...p, dayflow: null });
  if (!r.ok) { toast(r.message, { icon: 'info' }); return; }
  S.df.foodDemo = false; saveDf();
  foodWritten(); evaluate(); applyTheme();
  if (inOnb) showOnboarding(3); else render();
  toast('FoodFlow-Sicherung übernommen', { icon: 'check' });
}
async function importAll(text) {
  const p = DF.backup.parse(text, FF);
  if (!p.ok) { toast(p.message, { icon: 'info', ms: 6500 }); return; }
  if (p.kind === 'foodflow') return importFood(text);
  const inOnb = S.onbStep > 0; // in der Einführung ist noch nichts da, was verloren gehen könnte
  if (!inOnb && !(await confirmDialog('Sicherung wiederherstellen?', `DayFlow${p.foodflow ? ' und FoodFlow' : ''} werden durch den Stand aus der Sicherung ersetzt.`, 'Wiederherstellen'))) return;
  await safetyBackup();
  const r = DF.backup.apply(LS, p);
  if (!r.ok) { toast(r.message, { icon: 'info' }); return; }
  S.df = DF.store.load(LS);
  if (inOnb) { S.df.onboarded = true; S.onbStep = 0; saveDf(); closeModal(); }
  initFeed(); foodWritten(); evaluate({ quiet: true }); applyTheme(); render(); afterTimetable();
  if (S.feed.mode === 'live') refresh(false);
  toast(r.message, { icon: 'check' });
}
function feedFromInput(value) {
  const url = DF.ics.toHttps(String(value || '').trim());
  if (!url) return { ok: false, message: 'Bitte die Kalender-Adresse einfügen.' };
  if (!/^https?:\/\/[^\s]+$/i.test(url)) return { ok: false, message: 'Die Adresse muss mit webcal://, https:// oder http:// beginnen.' };
  return { ok: true, url };
}

/* ---------- Aktionen ---------- */
function toggleMeal(el) {
  const k = el.dataset.k, key = today();
  const before = S.g, wasDone = !!(before && before.today && before.today.allDone);
  DF.food.toggleEaten(LS, FF, key, k);
  foodWritten();
  const { g } = evaluate();
  render();
  const meal = S.fday && S.fday.meals.find(m => m.k === k);
  const btn = document.querySelector(`.tick[data-k="${k}"]`);
  if (meal && meal.eaten && btn) {
    btn.classList.add('pop');
    const delta = g.xp - (before ? before.xp : 0);
    if (S.df.prefs.game && delta > 0) fly(btn, `+${delta} XP`);
  }
  if (!wasDone && g.today && g.today.allDone) {
    toast('Alle Mahlzeiten abgehakt – Tagesziel erreicht!', { icon: 'check', xp: S.df.prefs.game ? DF.game.XP.allDone : 0 });
    confetti();
  }
}
function toggleStudy(el) {
  const key = today(), on = !S.df.game.study[key];
  if (on) S.df.game.study[key] = true; else delete S.df.game.study[key];
  saveDf();
  const before = S.g ? S.g.xp : 0;
  evaluate(); render();
  if (modalOpen() && S.modalExam) {
    const x = S.T && S.T.exams.find(e => e.id === S.modalExam);
    if (x) modal(DF.views.examModal(x, ctx()), { label: x.subject, onClose: () => { S.modalExam = null; } });
  }
  const target = document.querySelector('[data-action="study"]') || el;
  if (on && S.df.prefs.game && S.g.xp > before) fly(target, `+${S.g.xp - before} XP`);
}

const ACTIONS = {
  nav: el => { closeModal(); go(el.dataset.view); },
  refresh: () => refresh(true),
  close: () => closeModal(),
  'demo-on': () => {
    S.df.timetable.demo = true; saveDf(); initFeed(); recompute(); render(); afterTimetable();
    toast('Beispieldaten aktiv – in den Einstellungen änderbar', { icon: 'sparkle' });
  },
  'tt-day': el => { S.ttPick = el.dataset.key; render(); },
  'goto-week': el => { S.weekStart = DF.tt.mondayOf(el.dataset.key); closeModal(); go('week'); render(); },
  'week-step': el => {
    const n = Number(el.dataset.n);
    S.weekStart = n === 0 ? null : DF.tt.addDays(DF.views.weekStart(ctx()), n);
    render();
  },
  lesson: el => {
    const l = S.T && S.T.lessons.find(x => x.id === el.dataset.id);
    if (l) modal(DF.views.lessonModal(l, ctx()), { label: l.subject });
  },
  exam: el => {
    const x = S.T && S.T.exams.find(e => e.id === el.dataset.id);
    if (!x) return;
    S.modalExam = x.id;
    modal(DF.views.examModal(x, ctx()), { label: x.subject, onClose: () => { S.modalExam = null; } });
  },
  eat: toggleMeal,
  study: toggleStudy,
  'food-day': el => openFood('plan', el.dataset.key),
  'food-tab': el => openFood(el.dataset.v),
  'import-food': () => pickFile(importFood),
  'import-all': () => pickFile(importAll),
  'export-all': async () => {
    try {
      const ok = await DF.native.saveFile(`DayFlow-Sicherung-${today()}.json`, backupText());
      if (ok) toast('Sicherung gespeichert', { icon: 'check' });
    } catch (e) { toast('Speichern abgebrochen.', { icon: 'info' }); }
  },
  'reveal-backups': () => DF.native.revealBackups(),
  'food-demo-on': () => {
    if (S.food) { toast('FoodFlow hat schon Daten – der Beispielplan wird nicht darübergeschrieben.', { icon: 'info' }); return; }
    try { LS.setItem(DF.food.KEY, JSON.stringify(DF.demo.foodflow(FF, today()))); } catch (e) { toast('Speichern fehlgeschlagen.', { icon: 'info' }); return; }
    S.df.foodDemo = true; saveDf(); foodWritten(); evaluate({ quiet: true }); applyTheme();
    if (S.onbStep) showOnboarding(3); else render();
    toast('Beispielplan geladen', { icon: 'sparkle' });
  },
  'food-demo-off': async () => {
    if (!(await confirmDialog('Beispielplan entfernen?', 'FoodFlow wird geleert, damit du deinen eigenen Plan anlegen oder importieren kannst.', 'Entfernen'))) return;
    LS.removeItem(DF.food.KEY);
    S.df.foodDemo = false; saveDf(); foodWritten(); evaluate({ quiet: true }); render();
    toast('Beispielplan entfernt', { icon: 'check' });
  },
  'feed-save': async () => {
    const input = document.getElementById('feedUrl'), exams = document.getElementById('examsUrl');
    const r = feedFromInput(input && input.value);
    if (!r.ok) { toast(r.message, { icon: 'info' }); if (input) input.focus(); return; }
    const ex = exams && exams.value.trim() ? feedFromInput(exams.value) : { ok: true, url: '' };
    if (!ex.ok) { toast('Arbeiten-Adresse: ' + ex.message, { icon: 'info' }); return; }
    const changed = r.url !== S.df.timetable.url;
    S.df.timetable.url = r.url; S.df.timetable.examsUrl = ex.url; S.df.timetable.demo = false;
    saveDf();
    if (changed) { try { LS.removeItem(CACHE_KEY); } catch (e) { /* egal */ } }
    initFeed(); recompute(); render();
    await refresh(true);
  },
  toggle: el => {
    const k = el.dataset.key, p = S.df.prefs;
    if (k === 'demo') {
      S.df.timetable.demo = !S.df.timetable.demo; saveDf(); initFeed(); recompute(); render(); afterTimetable();
      if (!S.df.timetable.demo && S.df.timetable.url) refresh(false);
      return;
    }
    if (!['game', 'menubar', 'remind'].includes(k)) return;
    p[k] = !p[k]; saveDf();
    if (k === 'game') evaluate({ quiet: true });
    render(); afterTimetable();
  },
  skin: el => setTheme(el.dataset.v, theme().mode),
  mode: el => setTheme(theme().skin, el.dataset.v),
  onboarding: () => showOnboarding(1),
  ...DF.bodyView.ACTIONS,
  'w-edit': () => { closeModal(); if (S.view !== 'today') go('today'); DF.home.setEditing(true); render(); },
  'w-done': () => { DF.home.setEditing(false); render(); },
  'w-gallery': () => { if (!DF.home.editing) { DF.home.setEditing(true); render(); } modal(DF.views.gallery(ctx()), { cls: 'wide', label: 'Modul hinzufügen' }); },
  'w-templates': () => { if (!DF.home.editing) { DF.home.setEditing(true); render(); } modal(DF.views.templates(), { label: 'Vorlagen' }); },
  'w-add': el => { const id = DF.home.add(el.dataset.type); if (!id) return; closeModal(); DF.home.reveal(id); toast(`${DF.layout.TYPES[el.dataset.type].title} hinzugefügt`, { icon: 'check' }); },
  'w-remove': el => { DF.home.remove(el.dataset.id); toast('Entfernt. „Rückgängig“ holt es zurück.', { icon: 'check' }); },
  'w-width': el => DF.home.width(el.dataset.id, Number(el.dataset.n)),
  'w-template': el => { closeModal(); DF.home.template(el.dataset.v); document.getElementById('view').scrollTop = 0; },
  'w-undo': () => DF.home.undo(),
  'rec-done': el => { const b = S.df.body.done, k = today(), list = b[k] || (b[k] = []), i = list.indexOf(el.dataset.id); if (i < 0) list.push(el.dataset.id); else list.splice(i, 1); saveDf(); render(); },
  water: el => { const t = S.df.tools, k = today(), n = Math.max(0, Math.min(40, (t.water[k] || 0) + Number(el.dataset.n))); if (n) t.water[k] = n; else delete t.water[k]; saveDf(); render(); if (n === t.waterGoal && el.dataset.n > 0) toast('Trinkziel erreicht', { icon: 'check' }); },
  'water-goal': el => { const t = S.df.tools; t.waterGoal = Math.max(4, Math.min(20, t.waterGoal + Number(el.dataset.n))); saveDf(); render(); },
  sleep: el => { const s = S.df.tools.sleep, k = today(); const h = s[k] ? s[k] + Number(el.dataset.n) : 8; if (h > 0 && h <= 16) s[k] = h; else delete s[k]; saveDf(); render(); },
  'todo-add': el => {
    const input = el.closest('.todo-add').querySelector('input'), text = input.value.trim(), t = S.df.tools;
    if (text) { t.todos.push({ id: Math.max(0, ...t.todos.map(x => x.id)) + 1, text: text.slice(0, 200), done: '' }); if (t.todos.length > 100) t.todos.shift(); input.value = ''; saveDf(); render(); }
    const again = document.querySelector('[data-todo-input]'); if (again) again.focus();
  },
  'todo-done': el => { const x = S.df.tools.todos.find(t => t.id === Number(el.dataset.id)); if (x) { x.done = x.done ? '' : today(); saveDf(); render(); } },
  'todo-del': el => { S.df.tools.todos = S.df.tools.todos.filter(t => t.id !== Number(el.dataset.id)); saveDf(); render(); },
  'todo-clear': () => { S.df.tools.todos = S.df.tools.todos.filter(t => !t.done); saveDf(); render(); },
  'timer-start': el => {
    const old = S.df.tools.timer, n = Number(el.dataset.n) * 60, total = n || (old && old.total) || 1500, left = n || (old && DF.views.timerLeft(old)) || total;
    S.df.tools.timer = { mode: el.dataset.v || (old && old.mode) || 'focus', total, left, end: Date.now() + left * 1000 }; saveDf(); render(); timerTick();
  },
  'timer-pause': () => { const t = S.df.tools.timer; if (!t) return; t.left = DF.views.timerLeft(t); t.end = 0; saveDf(); render(); },
  'timer-reset': () => { S.df.tools.timer = null; saveDf(); render(); },
  'count-edit': el => modal(DF.views.countDialog(el.dataset.id, S.df.home.data[el.dataset.id]), { label: 'Countdown' }),
  'count-save': el => { S.df.home.data[el.dataset.id] = { title: document.getElementById('cdTitle').value.trim().slice(0, 60), date: document.getElementById('cdDate').value }; saveDf(); closeModal(); render(); },
  'onb-next': el => {
    if (el.dataset.step === '1') {
      const n = document.getElementById('onbName');
      S.df.profile.name = n ? n.value.trim().slice(0, 40) : S.df.profile.name; saveDf();
      showOnboarding(2);
    } else showOnboarding(3);
  },
  'onb-feed': async () => {
    const input = document.getElementById('onbUrl'), note = document.getElementById('onbFeedNote');
    const r = feedFromInput(input && input.value);
    const say = (cls, text) => { if (note) { note.className = 'note ' + cls; note.textContent = text; } };
    if (!r.ok) { say('err', r.message); return; }
    S.df.timetable.url = r.url; S.df.timetable.examsUrl = ''; S.df.timetable.demo = false; saveDf();
    try { LS.removeItem(CACHE_KEY); } catch (e) { /* egal */ }
    initFeed(); say('', 'Wird geladen …');
    const ok = await refresh(false);
    if (ok && S.T) { say('ok', `Verbunden: ${S.T.lessons.length} Stunden, ${S.T.exams.length} Arbeiten.`); setTimeout(() => { if (S.onbStep === 2) showOnboarding(3); }, 900); }
    else say('err', S.feed.error || 'Laden fehlgeschlagen.');
  },
  'onb-demo': () => { S.df.timetable.demo = true; saveDf(); initFeed(); recompute(); render(); afterTimetable(); showOnboarding(3); },
  'onb-food-new': () => { finishOnboarding(); openFood('plan'); },
  'onb-done': () => finishOnboarding(),
  'confirm-yes': () => { const r = S.confirm; S.confirm = null; if (r) r(true); closeModal(); },
  'confirm-no': () => { const r = S.confirm; S.confirm = null; if (r) r(false); closeModal(); }
};

/* ---------- Fokus-Timer ---------- */
let timerId = null;
function timerTick() {
  clearTimeout(timerId);
  const t = S.df && S.df.tools.timer;
  if (!t || !t.end) return;
  const left = DF.views.timerLeft(t);
  if (!left) {
    S.df.tools.timer = null; saveDf(); render({ passive: true });
    toast(t.mode === 'focus' ? 'Geschafft! Zeit für eine kurze Pause.' : 'Pause vorbei, weiter geht’s.', { icon: 'clock', ms: 9000 });
    return;
  }
  document.querySelectorAll('[data-timer-text]').forEach(el => { el.textContent = DF.views.timerText(t); });
  document.querySelectorAll('[data-timer-ring]').forEach(el => { el.style.strokeDashoffset = 2 * Math.PI * 54 * (1 - left / t.total); });
  timerId = setTimeout(timerTick, 500);
}

/* ---------- Ereignisse ---------- */
document.addEventListener('input', e => {
  const id = e.target.dataset && e.target.dataset.note; if (!id) return;
  S.df.home.data[id] = { text: e.target.value.slice(0, 5000) };
  clearTimeout(S.noteTimer); S.noteTimer = setTimeout(saveDf, 400);
});
root.addEventListener('pagehide', () => { if (S.df && S.noteTimer) DF.store.save(LS, S.df); });
document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (el && !el.disabled) {
    const fn = ACTIONS[el.dataset.action];
    if (fn) { e.preventDefault(); fn(el, e); }
    return;
  }
  if (e.target.id === 'modal' && !S.onbStep) closeModal();
});
document.addEventListener('change', e => {
  const f = e.target.dataset && e.target.dataset.field;
  if (f === 'name') { S.df.profile.name = e.target.value.trim().slice(0, 40); saveDf(); }
  if (f === 'remindMin') { S.df.prefs.remindMin = Number(e.target.value) || 5; saveDf(); scheduleReminders(); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-todo-input]')) { e.preventDefault(); ACTIONS['todo-add'](e.target); }
  if (S.view === 'today' && DF.home.key(e)) return;
  if (e.key === 'Enter' && e.target.id === 'feedUrl') { e.preventDefault(); ACTIONS['feed-save'](); }
  if (e.key === 'Enter' && e.target.id === 'onbUrl') { e.preventDefault(); ACTIONS['onb-feed'](); }
  if (e.key === 'Enter' && e.target.id === 'onbName') { e.preventDefault(); ACTIONS['onb-next']({ dataset: { step: '1' } }); }
});
function onKey(e) {
  if (e.key === 'Escape' && modalOpen() && !S.onbStep) { closeModal(); return; }
  if (e.key === 'Escape' && !modalOpen() && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) {
    if (S.view === 'today' && DF.home.editing) { if (!DF.home.cancelDrag()) ACTIONS['w-done'](); return; }
    if (S.view === 'body' && DF.bodyView.back()) return;
  }
  const mod = e.metaKey || e.ctrlKey;
  if (!mod || e.altKey || e.shiftKey) return;
  const map = { 1: 'today', 2: 'week', 3: 'food', 4: 'body', 5: 'progress', ',': 'settings' };
  if (map[e.key]) { e.preventDefault(); if (!S.onbStep) { closeModal(); go(map[e.key]); } }
  else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); refresh(true); }
}
document.addEventListener('keydown', onKey);
document.addEventListener('mouseover', e => {
  const c = e.target.closest && e.target.closest('[data-tip]');
  if (c) tip(c, c.dataset.tip); else untip();
});
root.addEventListener('storage', e => {
  if (e.key !== DF.food.KEY && e.key !== null) return;
  clearTimeout(S.storageTimer);
  S.storageTimer = setTimeout(() => { readFood(); evaluate(); applyTheme(); render({ passive: true }); scheduleBackup(); }, 180);
});

/* ---------- Uhr ---------- */
function checkin() {
  if (!S.df.onboarded || DEMO_PARAM) return;
  const k = today();
  if (S.df.game.checkins[k]) return;
  const n = now();
  S.df.game.checkins[k] = pad(n.getHours()) + ':' + pad(n.getMinutes());
  saveDf();
}
function dayChanged() {
  S.ttPick = null; S.weekStart = null;
  if (S.df.timetable.demo) initFeed();
  checkin(); recompute(); render({ passive: true }); afterTimetable();
}
function tick() {
  const n = now(), key = DF.tt.dateKey(n), minute = key + ' ' + n.getHours() + ':' + n.getMinutes();
  if (key !== S.day) { S.day = key; S.minute = minute; dayChanged(); return; }
  if (minute === S.minute) return;
  S.minute = minute;
  if ((S.view === 'today' || S.view === 'week') && !modalOpen()) render({ passive: true });
  updateMenubar();
}
function onFocus() {
  tick();
  if (S.feed.mode === 'live' && Date.now() - (S.feed.updated || 0) > STALE_MS) refresh(false);
}

/* ---------- Beispieldaten für Tests und Screenshots ---------- */
function seedDemo() {
  if (!LS.getItem(DF.store.KEY)) {
    const d = DF.store.defaults();
    d.onboarded = true; d.profile.name = params.get('name') || 'Alex'; d.timetable.demo = true;
    if (params.get('mode') === 'light') d.prefs.mode = 'light';
    for (let i = 1; i <= 6; i++) d.game.checkins[DF.tt.addDays(today(), -i)] = i % 2 ? '06:48' : '07:20';
    d.game.checkins[today()] = '06:55';
    d.game.study[DF.tt.addDays(today(), -1)] = true;
    const ago = n => DF.tt.addDays(today(), -n);
    d.body.log = { [ago(2)]: { hamstrings: { r: 2 } }, [ago(1)]: { hamstrings: { r: 2 }, wade: { l: 1, r: 1 } }, [today()]: { hamstrings: { r: 1 }, wade: { l: 2 } } };
    d.tools.water[today()] = 3; [7.5, 8.25, 7, 8, 8.5, 7.75, 8.25].forEach((h, i) => { d.tools.sleep[ago(6 - i)] = h; });
    d.tools.todos = [{ id: 1, text: 'Spikes einpacken', done: '' }, { id: 2, text: 'Referat vorbereiten', done: '' }];
    DF.store.save(LS, d);
  }
  if (!LS.getItem(DF.food.KEY)) {
    const s = DF.demo.foodflow(FF, today());
    if (params.get('mode') === 'light') s.mode = 'light';
    if (params.get('skin')) s.skin = params.get('skin');
    LS.setItem(DF.food.KEY, JSON.stringify(s));
  }
}

/* ---------- Start ---------- */
async function start() {
  if (DF.native.has) document.documentElement.classList.add('native');
  if (DF.native.windows) document.documentElement.classList.add('windows');
  if (DEMO_PARAM) seedDemo();
  else await maybeRestore();
  S.df = DF.store.load(LS);
  applyTheme();
  S.day = today();
  const v = params.get('view');
  if (v) S.view = v;
  DF.bodyView.init(BODY);
  initFeed(); readFood();
  if (S.df.onboarded) checkin();
  evaluate({ quiet: DEMO_PARAM });
  render();
  if (S.view === 'food') openFoodTab(params.get('tab') || 'plan');
  if (!S.df.onboarded) showOnboarding(1);
  afterTimetable(); timerTick();
  if (S.feed.mode === 'live' && (S.feed.status !== 'ok' || !S.feed.updated || Date.now() - S.feed.updated > STALE_MS)) refresh(false);
  setInterval(tick, 15000);
  setInterval(() => { if (S.feed.mode === 'live') refresh(false); }, REFRESH_MS);
  root.addEventListener('focus', onFocus);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) onFocus(); });
  DF.native.send('ready', { version: VERSION });
}

DF.app = {
  version: VERSION,
  errors, focusKey,
  command(name, arg) {
    if (name === 'nav') { if (!S.onbStep) { closeModal(); go(arg); } }
    else if (name === 'refresh') refresh(true);
    else if (name === 'export') ACTIONS['export-all']();
    else if (name === 'import') ACTIONS['import-all']();
    else if (name === 'settings') { closeModal(); go('settings'); }
  },
  flushBackup: () => (DEMO_PARAM ? null : backupText()),
  snapshot: () => ({ view: S.view, xp: S.g && S.g.xp, level: S.g && S.g.level.level, feed: S.feed.status, lessons: S.T ? S.T.lessons.length : 0, food: !!S.food, holo: DF.bodyView.status(), holoTries: DF.bodyView.tries, errors: errors.slice() }),
  _state: S
};

start().catch(e => { errors.push(String(e && e.message || e)); console.error(e); });
})(typeof window !== 'undefined' ? window : globalThis);
