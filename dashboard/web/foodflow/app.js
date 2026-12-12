/* FoodFlow 9 · Oberfläche, Speicherung und Bedienung. Ersetzt die früheren Zusatzdateien
   (week, studio, kitchen, menu, journal, personal), die sich gegenseitig überschrieben haben. */
'use strict';
const APP_VERSION = '9.7';
const KEY = 'foodflow-v2';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const today = () => FF.fmt(new Date());
const nf = n => Number(n).toLocaleString('de-DE');
const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const WD_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

/* ---------- Laden & Speichern ---------- */
let storageOK = true, blockSave = false, loadWarning = '';
function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { storageOK = false; return FF.initial(); }
  if (!raw) return FF.initial();
  try { return FF.migrate(JSON.parse(raw)); } catch (e) {
    try { localStorage.setItem(KEY + '-unlesbar', raw); loadWarning = 'Die gespeicherten Daten waren nicht lesbar. Eine Rohkopie wurde aufbewahrt. Importiere bei Bedarf eine Sicherung.'; }
    catch (e2) { blockSave = true; loadWarning = 'Die gespeicherten Daten sind nicht lesbar. Um sie nicht zu überschreiben, speichert FoodFlow erst nach dem Import einer Sicherung wieder.'; }
    return FF.initial();
  }
}
let state = load();
function save() {
  if (blockSave) return false;
  try { localStorage.setItem(KEY, JSON.stringify(state)); storageOK = true; return true; }
  catch (e) { storageOK = false; return false; }
}
function persist(msg) { const ok = save(); if (!ok && !blockSave) toast(msg || 'Speichern fehlgeschlagen. Der Browser-Speicher ist voll – bitte Sicherung exportieren und große Bilder entfernen.'); return ok; }
/** Meldung im obersten offenen Fenster anzeigen (sonst läge sie unsichtbar hinter dem Dialog). */
const TOAST = document.getElementById('toast'); // feste Referenz: Dialoge ersetzen ihren Inhalt, die Meldung wird dann neu eingehängt
function toastHost() { const t = TOAST, open = $$('dialog').filter(d => d.open).pop(); const host = open || document.body; if (t.parentNode !== host) host.append(t); return t; }
function toast(text) { const t = toastHost(); t.textContent = text; t.classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => t.classList.remove('show'), 4200); }

/* ---------- Katalog-Cache ---------- */
let catalog = [], byId = new Map(), imap = new Map();
function refresh() { catalog = FF.buildCatalog(state); byId = new Map(catalog.map(r => [r.id, r])); imap = FF.ingMap(state); }
refresh();
if (!loadWarning) save(); // migrierten Stand einmal sichern

/* ---------- Ansichtszustand ---------- */
const ui = {
  tab: state.onboarded ? 'plan' : 'ingredients', plan: 'day', cal: false, calMonth: null,
  week: FF.startMonday(today()), day: today(), month: today().slice(0, 7),
  shelf: 'ready', kind: 'all', rq: '', rtag: '',
  iq: '', ifilter: 'all', icat: 'Alle', ipage: 0,
  shopFrom: null, shopTo: null, shopManual: false, pattern: null,
  dview: 'new', dcuisine: 'Alle'
};

/* ---------- Hilfen ---------- */
const dLong = d => FF.parse(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
const dShort = d => FF.parse(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
function rangeLabel(a, b) { return a.slice(0, 7) === b.slice(0, 7) ? FF.parse(a).getDate() + '.–' + dShort(b) : dShort(a) + ' – ' + dShort(b); }
function relDay(d) { const t = today(); return d === t ? 'Heute' : d === FF.addDays(t, 1) ? 'Morgen' : d === FF.addDays(t, -1) ? 'Gestern' : ''; }
function target(date) { return state.settings.kcal - (FF.isTraining(state, date) ? 0 : 200); }
function seg(options, current, action) { return '<div class="seg" role="group">' + options.map(([v, t]) => `<button type="button" data-action="${action}" data-v="${esc(v)}" aria-pressed="${v === current}">${t}</button>`).join('') + '</div>'; }
function art(r, cls = 'art') { return `<span class="${cls}" aria-hidden="true">${r && r.photo && FF.IMG_RE.test(r.photo) ? `<img src="${r.photo}" alt="">` : esc((r && r.emoji) || '🍲')}</span>`; }
function plural(n, one, many) { return nf(n) + ' ' + (n === 1 ? one : many); }
function fillWeekOf(date) { if (FF.fillDates(state, catalog, FF.weekDates(FF.mondayOf(date)), today())) persist(); }
function eatenOf(date, k) { return state.eaten[date + ':' + k]; }
function emptyText(date, k, res) {
  if (res.missing) return 'Rezept nicht mehr vorhanden';
  if (k === 'b' && FF.weekday(date) >= 5) return 'Am Wochenende selbst wählen';
  if (date < today()) return 'Nicht geplant';
  return 'Kein freigegebenes Rezept';
}
function statusChip(date) { const t = FF.isTraining(state, date); return `<span class="chip ${t ? 'chip-train' : ''}">${t ? 'Trainingstag' : 'Ruhetag'}</span>`; }

/* ---------- Rendern ---------- */
function render() {
  refresh(); applyTheme(); renderAvatar();
  $$('[data-tab]').forEach(b => { if (b.closest('.side-nav,.bottom-nav,.topbar')) { const on = b.dataset.tab === ui.tab; b.classList.toggle('active', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); } });
  if (ui.tab === 'nutrition') ui.tab = 'settings'; // „Sport“ gibt es seit 9.5 nicht mehr
  const views = { discover: discoverView, plan: planView, ingredients: ingredientsView, recipes: recipesView, shopping: shoppingView, settings: settingsView };
  const warn = (loadWarning ? `<p class="notice warn">${esc(loadWarning)}</p>` : '') + (!storageOK ? '<p class="notice warn">Lokale Speicherung ist gerade nicht möglich. Bitte exportiere eine Sicherung, bevor du die Seite schließt.</p>' : '');
  $('#app').innerHTML = warn + views[ui.tab]();
  afterRender();
}
function go(tab) { ui.tab = tab; render(); window.scrollTo(0, 0); $('#app').focus({ preventScroll: true }); }

/* ---------- Plan (9.5: Tagesansicht mit Kalender, Wochenleiste, Makros und Häkchen) ---------- */
function planView() {
  const date = ui.day;
  return dateHeader(date) + (ui.plan === 'edit' ? editView() : dayView());
}
const WD1 = ['M', 'D', 'M', 'D', 'F', 'S', 'S'];
function dateHeader(date) {
  const rel = relDay(date), wd = FF.weekday(date);
  return `<div class="day-head"><button type="button" class="day-title" data-action="cal-toggle" aria-expanded="${!!ui.cal}" aria-controls="cal">
      <span>${rel || WD_LONG[wd]}</span><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <small class="muted">${rel ? WD_LONG[wd] + ', ' : ''}${dLong(date)}${FF.isTraining(state, date) ? ' · Trainingstag' : ' · Ruhetag'}</small></div>
    ${ui.cal ? calendar(ui.calMonth || date.slice(0, 7), date) : ''}${weekStrip(date)}`;
}
function calendar(month, sel) {
  const [y, m] = month.split('-').map(Number), first = FF.fmt(new Date(y, m - 1, 1, 12)), days = new Date(y, m, 0).getDate(), t = today();
  const title = new Date(y, m - 1, 1, 12).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
  let cells = '<span></span>'.repeat(FF.weekday(first));
  for (let n = 1; n <= days; n++) {
    const d = month + '-' + String(n).padStart(2, '0');
    cells += `<button type="button" class="cal-day${d === t ? ' is-today' : ''}" data-action="pick-day" data-date="${d}" aria-pressed="${d === sel}" aria-label="${dLong(d)}">${n}</button>`;
  }
  return `<div class="cal" id="cal"><div class="cal-top"><strong>${esc(title)}</strong>${month !== t.slice(0, 7) ? '<button type="button" class="link" data-action="pick-day" data-date="' + t + '">Heute</button>' : ''}<span class="spacer"></span>
      <button type="button" class="icon-btn" data-action="cal-month" data-n="-1" aria-label="Vormonat">‹</button><button type="button" class="icon-btn" data-action="cal-month" data-n="1" aria-label="Folgemonat">›</button></div>
    <div class="cal-grid">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(w => `<small>${w}</small>`).join('')}${cells}</div></div>`;
}
/** Wochenleiste: Kreis füllt sich mit dem Anteil abgehakter Mahlzeiten. */
function weekStrip(sel) {
  const t = today();
  return `<div class="wstrip" role="group" aria-label="Woche">${FF.weekDates(FF.mondayOf(sel)).map(d => {
    const tot = FF.dayTotals(state, byId, d, imap), share = tot.meals ? tot.done / tot.meals : 0, full = tot.meals > 0 && tot.done === tot.meals;
    const circ = 2 * Math.PI * 15;
    return `<button type="button" class="wday${d === sel ? ' is-sel' : ''}${d === t ? ' is-today' : ''}" data-action="pick-day" data-date="${d}" aria-pressed="${d === sel}" aria-label="${WD_LONG[FF.weekday(d)]}, ${dLong(d)}: ${tot.done} von ${tot.meals} Mahlzeiten abgehakt">
      <b>${WD1[FF.weekday(d)]}</b><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" class="ring-bg"/>${share ? `<circle cx="18" cy="18" r="15" class="ring" stroke-dasharray="${(share * circ).toFixed(1)} ${circ.toFixed(1)}"/>` : ''}${full ? '<path d="M12 18.5l4 4 8-9" class="ring-tick"/>' : ''}</svg></button>`;
  }).join('')}</div>`;
}
function bar(v, goal) { const p = goal > 0 ? Math.min(100, Math.max(0, v / goal * 100)) : 0; return `<span class="bar" aria-hidden="true"><i style="width:${p.toFixed(1)}%"></i></span>`; }
function macroCards(tot, g) {
  const e = tot.eaten, left = g.kcal - e[0];
  const col = (label, v, goal) => `<div class="mc-col"><span class="mc-label">${label}</span><span class="mc-val"><b>${nf(v)} g</b><small>/ ${nf(goal)}</small></span>${bar(v, goal)}</div>`;
  return `<section class="mcard" aria-label="Kalorien heute"><span class="mc-label">Kalorien</span>
      <div class="mc-row"><span class="mc-val big"><b>${nf(e[0])} kcal</b><small>/ ${nf(g.kcal)}</small></span><span class="mc-left"><b>${nf(Math.abs(left))}</b> ${left >= 0 ? 'übrig' : 'zu viel'}</span></div>
      ${bar(e[0], g.kcal)}<small class="muted mc-plan">Geplant: ca. ${nf(tot.planned[0])} kcal · ${nf(tot.planned[1])} g Eiweiß${tot.unknown ? ' · einige Werte unbekannt' : ''}${tot.ignored ? ' · ohne ignorierte Zutaten' : ''}${tot.estimated ? ' · teils geschätzt (EL/TL)' : ''}</small></section>
    <section class="mcard three" aria-label="Makros heute">${col('Kohlenhydrate', e[2], g.c)}${col('Fette', e[3], g.f)}${col('Eiweiß', e[1], g.p)}</section>`;
}
function suggestBlock(date, tot) {
  if (date < today()) return '';
  const sug = FF.suggestFill(state, catalog, date, tot, imap);
  if (!sug.list.length) return '';
  const gap = [sug.gapK > 150 ? `ca. ${nf(Math.round(sug.gapK))} kcal` : '', sug.gapP > 15 ? `${nf(Math.round(sug.gapP))} g Eiweiß` : ''].filter(Boolean).join(' und ');
  return `<section class="panel suggest"><h2>Ziel noch nicht erreicht</h2><p class="muted small">Im Plan fehlen ${gap}. Vorschläge:</p>${sug.list.map(({ recipe: r, n }) => {
    const slot = FF.freeSlot(state, date, r);
    return `<div class="sug-row">${art(r)}<button type="button" class="sug-open" data-action="recipe" data-id="${esc(r.id)}"><strong>${esc(r.name)}</strong><small>ca. ${nf(n[0])} kcal${n[1] != null ? ' · ' + nf(n[1]) + ' g Eiweiß' : ''}</small></button>
      <button type="button" class="small primary" data-action="fill-slot" data-id="${esc(r.id)}">${slot ? 'Als ' + FF.MEALS[slot] : 'Statt Snack'}</button></div>`;
  }).join('')}</section>`;
}
function dayView() {
  const date = ui.day; fillWeekOf(date);
  const d = FF.peekDay(state, date), t = today();
  if (d.excluded) return '<div class="panel empty-state"><p>Dieser Tag ist ausgelassen. Es wird nichts geplant oder eingekauft.</p></div>' + editButton();
  const tot = FF.dayTotals(state, byId, date, imap), g = FF.goals(state, date), off = [];
  const rows = FF.MEAL_KEYS.map(k => {
    const res = FF.resolve(state, byId, date, k), m = res.meal, workout = FF.WORKOUT_KEYS.includes(k);
    if (workout && !FF.isTraining(state, date)) return '';
    if (!m.active) { off.push(FF.MEALS[k]); return ''; }
    const e = eatenOf(date, k), r = e ? byId.get(e.id) : res.recipe;
    if (!r && !e) {
      if (workout) return ''; // optionale Pre-/Post-Workout-Plätze stehen unter „Tag bearbeiten“
      return `<div class="mrow empty"><span class="mrow-body"><small>${FF.MEALS[k]}</small><span class="muted">${emptyText(date, k, res)}</span></span></div>`;
    }
    const portions = e ? e.portions : m.portions, n = r ? FF.nutrition(state, r, portions, imap) : [null, null, null, null];
    const info = [FF.MEALS[k] + (res.prep && !e ? ' · vorgekocht' : '') + (m.trial ? ' · Probiergericht' : ''), portions !== 1 ? plural(portions, 'Portion', 'Portionen') : '', n[0] != null ? 'ca. ' + nf(n[0]) + ' kcal' : '', n[1] != null ? nf(n[1]) + ' g Eiweiß' : ''].filter(Boolean).join(' · ');
    const main = r ? `<button type="button" class="mrow-body" data-action="recipe" data-id="${esc(r.id)}">${art(r)}<span><strong>${esc(e ? e.name : r.name)}</strong><small>${info}</small></span></button>`
      : `<span class="mrow-body">${art({ emoji: e.emoji })}<span><strong>${esc(e.name)}</strong><small>${info}</small></span></span>`;
    const check = date <= t ? `<button type="button" class="check${e ? ' on' : ''}" data-action="eat" data-key="${date}:${k}" aria-pressed="${!!e}" aria-label="${esc(e ? e.name : r.name)} als gegessen abhaken"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9"/></svg></button>` : '';
    return `<div class="mrow${e ? ' is-done' : ''}">${main}${check}</div>`;
  }).join('');
  const sug = date >= t ? FF.suggestFill(state, catalog, date, tot, imap) : { list: [] };
  return `<div class="day-grid"><div class="day-side">${macroCards(tot, g)}</div>
    <div class="day-main"><section class="meals-list">${rows || '<p class="muted mrow">Noch nichts geplant.</p>'}</section>${editButton(sug.list.length)}</div></div>`;
}
function editButton(hints) { return `<div class="day-actions"><button type="button" class="primary wide" data-action="edit-day">Tag bearbeiten${hints ? ' <span class="badge" title="Vorschläge zum Tagesziel">Ziel offen</span>' : ''}</button></div>`; }

function editView() {
  const date = ui.day; fillWeekOf(date);
  const d = FF.peekDay(state, date), wd = FF.weekday(date), patternT = FF.patternTraining(state, date);
  const sw = (change, checked, label, hint = '', extra = '') => `<label class="switch"><input type="checkbox" data-change="${change}" ${extra} ${checked ? 'checked' : ''}><span class="switch-ui" aria-hidden="true"></span><span>${label}${hint ? `<small>${hint}</small>` : ''}</span></label>`;
  const tot = FF.dayTotals(state, byId, date, imap), t = today();
  let html = suggestBlock(date, tot);
  if (!d.excluded && FF.isTraining(state, date) && date >= t) {
    const free = FF.WORKOUT_KEYS.filter(k => d.meals[k] && d.meals[k].active && !d.meals[k].id);
    if (free.length) html += `<section class="panel"><h2>Training: optionale Mahlzeiten</h2><div class="row-btns tight">${free.map(k => `<button type="button" class="small" data-action="slot-suggest" data-k="${k}">+ ${FF.MEALS[k]} vorschlagen</button>`).join('')}</div></section>`;
  }
  const off = FF.MEAL_KEYS.filter(k => d.meals[k] && !d.meals[k].active && (!FF.WORKOUT_KEYS.includes(k) || FF.isTraining(state, date))).map(k => FF.MEALS[k]);
  html += '<section class="panel"><h2>Tag</h2>' + (off.length ? `<p class="muted small">Ausgeschaltet: ${off.join(', ')}</p>` : '');
  html += sw('day-flag', d.excluded, 'Ganzen Tag auslassen', 'Keine Planung und kein Einkauf für diesen Tag.', 'data-flag="excluded"');
  html += sw('day-training', FF.isTraining(state, date), 'Trainingstag', (d.trainingCustom ? `Ausnahme für diesen Tag · Muster: ${patternT ? 'Training' : 'Ruhetag'}` : 'Laut Trainingsrhythmus aus den Einstellungen') + ' · Pre-/Post-Workout nur an Trainingstagen');
  if (d.trainingCustom) html += '<button type="button" class="link" data-action="training-reset">Auf Trainingsrhythmus zurücksetzen</button>';
  html += sw('day-flag', d.prep, 'Mittags fürs Abendessen vorkochen', 'Abendessen = Mittagessen, Mengen landen gemeinsam auf der Einkaufsliste.', 'data-flag="prep"');
  if (wd === 5) html += sw('day-flag', d.trial, 'Mittags etwas Neues probieren', 'Erlaubt Rezepte mit neutralen Zutaten.', 'data-flag="trial"');
  html += '</section>';
  if (!d.excluded) html += FF.MEAL_KEYS.filter(k => !FF.WORKOUT_KEYS.includes(k) || FF.isTraining(state, date)).map(k => mealEditor(date, d, k)).join('');
  const breakfasts = catalog.filter(r => FF.fits(r, 'b') && FF.safe(state, r, false, imap));
  html += `<section class="panel"><h2>Ganze Woche</h2><label class="field">Festes Frühstück Montag–Freitag<select data-change="fixed"><option value="">Abwechseln</option>${breakfasts.map(r => `<option value="${esc(r.id)}" ${state.fixed === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>
    <p class="muted small">${breakfasts.length ? 'Gilt ab heute für Werktage. Am Wochenende wählst du selbst.' : 'Noch kein freigegebenes Frühstücksrezept. Lege unter „Rezepte“ eins an.'}</p></section>`;
  return html + '<div class="sticky-action"><button type="button" class="primary wide" data-action="edit-done">Fertig</button></div>';
}
function mealEditor(date, d, k) {
  const m = d.meals[k], res = FF.resolve(state, byId, date, k);
  let html = `<section class="panel meal-edit"><label class="switch"><input type="checkbox" data-change="meal-active" data-k="${k}" ${m.active ? 'checked' : ''}><span class="switch-ui" aria-hidden="true"></span><span><strong>${FF.MEALS[k]}</strong></span></label>`;
  if (!m.active) return html + '</section>';
  if (k === 'a' && d.prep) {
    html += `<p class="muted">Wird mittags mitgekocht: <strong>${res.recipe ? esc(res.recipe.name) : 'noch kein Mittagessen'}</strong></p>`;
  } else {
    const options = catalog.filter(r => FF.allowed(state, date, k, r, imap));
    const cur = m.id && byId.get(m.id), curOk = cur && options.includes(cur);
    html += `<div class="pick-row"><label class="field grow">Rezept<select data-change="meal-pick" data-k="${k}"><option value="">${options.length ? 'Kein Rezept' : 'Kein freigegebenes Rezept'}</option>${cur && !curOk ? `<option value="${esc(cur.id)}" selected>${esc(cur.name)} (nicht freigegeben)</option>` : ''}${options.map(r => `<option value="${esc(r.id)}" ${r.id === m.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>
      <button type="button" data-action="swap" data-k="${k}" ${options.length < 2 && curOk ? 'disabled' : ''}>↻ Tauschen</button></div>`;
    if (res.missing) html += '<p class="warn small">Das zuvor geplante Rezept wurde gelöscht.</p>';
    if (k === 'b' && FF.weekday(date) >= 5) html += '<p class="muted small">Am Wochenende entscheidest du selbst.</p>';
  }
  html += `<div class="stepper-row"><span>Portionen</span><div class="stepper"><button type="button" data-action="portions" data-k="${k}" data-n="-0.5" aria-label="${FF.MEALS[k]}: eine halbe Portion weniger">−</button><input type="number" inputmode="decimal" min="0.5" max="12" step="0.5" value="${m.portions}" data-change="portions" data-k="${k}" aria-label="Portionen ${FF.MEALS[k]}"><button type="button" data-action="portions" data-k="${k}" data-n="0.5" aria-label="${FF.MEALS[k]}: eine halbe Portion mehr">+</button></div></div>`;
  return html + '</section>';
}


/* ---------- Rezepte ---------- */
function recipesView() {
  const ready = catalog.filter(r => FF.safe(state, r, false, imap));
  const tags = [...new Set(catalog.flatMap(FF.tagsOf))].sort((a, b) => a.localeCompare(b, 'de'));
  if (ui.rtag && !tags.includes(ui.rtag)) ui.rtag = '';
  const removedBuiltIns = (state.removed || []).filter(id => /^menu-/.test(id)).length;
  return `<div class="page-head"><div><h1>Rezepte</h1><p class="muted">${ready.length} von ${catalog.length} freigegeben</p></div>
</div>
    ${seg([['ready', `Meine Auswahl (${ready.length})`], ['other', `Weitere (${catalog.length - ready.length})`]], ui.shelf, 'shelf')}
    <div class="filters">
      <input type="search" class="grow" data-input="rq" value="${esc(ui.rq)}" placeholder="Rezept oder Zutat suchen" aria-label="Rezepte suchen">
      <select data-change="rkind" aria-label="Mahlzeit filtern">${Object.entries({ all: 'Alle Mahlzeiten', ...FF.GROUPS }).map(([v, t]) => `<option value="${v}" ${v === ui.kind ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <select data-change="rtag" aria-label="Tag filtern"><option value="">Alle Tags</option>${tags.map(t => `<option ${t === ui.rtag ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
    </div>
    <div class="filters small-filters">
      <label class="field">Ernährung<select data-change="diet">${[['all', 'Gemischt'], ['vegetarian', 'Vegetarisch'], ['vegan', 'Vegan']].map(([v, t]) => `<option value="${v}" ${state.settings.diet === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="field">Max. Kochzeit<select data-change="maxtime">${[15, 25, 30, 45, 60].map(n => `<option value="${n}" ${state.settings.maxTime === n ? 'selected' : ''}>${n} Minuten</option>`).join('')}</select></label>
    </div>
    <div id="recipe-grid">${recipeGrid()}</div>
    ${removedBuiltIns ? `<p class="center"><button type="button" class="link" data-action="restore-recipes">${plural(removedBuiltIns, 'gelöschtes Standardrezept', 'gelöschte Standardrezepte')} wiederherstellen</button></p>` : ''}
    <button type="button" class="fab" data-action="new-recipe" aria-label="Rezept erstellen"><svg aria-hidden="true"><use href="#i-plus"/></svg>Rezept</button>`;
}
function recipeGrid() {
  const q = ui.rq.trim().toLowerCase();
  const planned = new Set(); for (const date of FF.weekDates(ui.week)) { const d = state.days[date]; if (d) for (const m of Object.values(d.meals)) if (m.active && m.id) planned.add(m.id); }
  const list = catalog.filter(r => {
    if ((ui.shelf === 'ready') !== FF.safe(state, r, false, imap)) return false;
    if (ui.kind !== 'all' && FF.groupOf(r.type) !== ui.kind) return false;
    if (ui.rtag && !FF.tagsOf(r).includes(ui.rtag)) return false;
    if (q) { const hay = [r.name, ...FF.tagsOf(r), ...r.items.map(x => (imap.get(x.id) || {}).name || '')].join(' ').toLowerCase(); if (!hay.includes(q)) return false; }
    return true;
  }).sort((a, b) => Number(state.favorites.includes(b.id)) - Number(state.favorites.includes(a.id)) || Number(planned.has(b.id)) - Number(planned.has(a.id)) || a.name.localeCompare(b.name, 'de'));
  if (!list.length) return `<div class="panel empty-state"><p>${ui.shelf === 'ready' ? 'Keine freigegebenen Rezepte für diese Auswahl. Gib unter „Zutaten“ weitere frei, passe die Filter an oder schau unter „Weitere“.' : 'Keine weiteren Rezepte für diese Auswahl.'}</p></div>`;
  return '<div class="grid">' + list.map(r => {
    const n = FF.nutrition(state, r, 1, imap), fav = state.favorites.includes(r.id);
    const ings = r.items.map(x => { const i = imap.get(x.id); return i ? esc(i.name) + (i.status !== 'like' ? ' <span class="warn" title="' + esc(FF.STATUS[i.status]) + '">⚠</span>' : '') : '<span class="warn">Zutat fehlt</span>'; }).join(' · ');
    return `<article class="rcard"><button type="button" class="rcard-open" data-action="recipe" data-id="${esc(r.id)}">${art(r, 'rart')}<span class="rbody"><strong>${esc(r.name)}</strong><small>${r.draft ? '<b class="badge-draft">Entwurf</b> ' : ''}${mins(r)} · ${FF.GROUPS[FF.groupOf(r.type)]}${n[0] != null ? ' · ca. ' + nf(n[0]) + ' kcal' : ' · Nährwerte unbekannt'}</small><span class="ings">${ings}</span>${FF.tagsOf(r).length ? `<span class="tags">${FF.tagsOf(r).map(t => `<span>${esc(t)}</span>`).join('')}</span>` : ''}</span></button>
      <button type="button" class="fav" data-action="fav" data-id="${esc(r.id)}" aria-pressed="${fav}" aria-label="${esc(r.name)} ${fav ? 'aus Favoriten entfernen' : 'als Favorit markieren'}">${fav ? '♥' : '♡'}</button></article>`;
  }).join('') + '</div>';
}

function showRecipe(id) {
  const r = byId.get(id), dlg = $('#recipeDialog');
  if (!r) { toast('Dieses Rezept ist nicht mehr vorhanden.'); return; }
  const n = FF.nutrition(state, r, 1, imap), fav = state.favorites.includes(r.id), tags = FF.tagsOf(r);
  const known = n.some(v => v != null);
  dlg.innerHTML = `<div class="dlg-head"><h2 id="recipe-title">${esc(r.emoji || '🍲')} ${esc(r.name)}</h2><button type="button" class="icon-btn" data-action="close-dialog" aria-label="Schließen">✕</button></div>
    ${r.photo && FF.IMG_RE.test(r.photo) ? `<img class="dlg-photo" src="${r.photo}" alt="${esc(r.name)}">` : ''}
    <p class="muted">${mins(r)} · ${FF.GROUPS[FF.groupOf(r.type)]} · Mengen pro Portion</p>${recipeSourceBlock(r)}
    ${tags.length ? `<p class="tags">${tags.map(t => `<span>${esc(t)}</span>`).join('')}</p>` : ''}
    ${recipeNutBlock(r)}
    <h3>Zutaten</h3><ul class="ing-list">${r.items.map(x => { const i = imap.get(x.id); return `<li><span>${nf(x.amount)} ${esc(x.unit)}</span> ${i ? esc(FS.label(i)) : '<span class="warn">Zutat fehlt</span>'}${i && i.product ? ' <small class="muted">(Produkt)</small>' : i && i.scan ? ` <small class="muted">(Makros: ${esc(i.scan.brand || i.scan.name || 'Scan')})</small>` : ''}${i && i.status !== 'like' ? ` <span class="warn small">· ${esc(FF.STATUS[i.status])}</span>` : ''}</li>`; }).join('')}</ul>
    <h3>Zubereitung</h3><p class="steps">${esc(r.steps) || '<span class="muted">Keine Zubereitung hinterlegt.</span>'}</p>
    <div class="dlg-actions"><button type="button" data-action="fav" data-id="${esc(r.id)}" aria-pressed="${fav}">${fav ? '♥ Favorit' : '♡ Favorit'}</button><button type="button" data-action="plan-recipe" data-id="${esc(r.id)}">Einplanen</button><button type="button" data-action="edit-recipe" data-id="${esc(r.id)}">Bearbeiten</button><button type="button" class="danger" data-action="delete-recipe" data-id="${esc(r.id)}">Löschen</button></div>`;
  if (!dlg.open) dlg.showModal();
}

/** 9.6 · Nährwerte pro Portion: automatisch berechnet, manuell gesetzte Werte gekennzeichnet, Gründe bei „unbekannt“. */
function recipeNutBlock(r) {
  const info = FF.nutritionInfo(state, r, imap), n = info.values;
  const cells = [['kcal', 0, ''], ['Protein', 1, ' g'], ['Kohlenhydrate', 2, ' g'], ['Fett', 3, ' g']].map(([l, j, u]) => `<span${info.manual[j] ? ' class="is-manual"' : ''}><b>${n[j] == null ? '?' : nf(n[j]) + u}</b><small>${l}${info.manual[j] ? ' · manuell' : ''}</small></span>`).join('');
  const anyManual = info.manual.some(Boolean), autoTxt = info.auto.map((v, j) => (v == null ? '?' : nf(v)) + [' kcal', ' g P', ' g KH', ' g F'][j]).join(' · ');
  return `<div class="nutri">${cells}</div><p class="muted small">Pro Portion${r.servings > 1 ? ` (Rezept ergibt ${r.servings} Portionen)` : ''}${n.includes(null) ? ', „?“ = unbekannt' : ''}.${anyManual ? ` Manuell gesetzte Werte haben Vorrang; automatisch wären es: ${autoTxt}.` : info.auto.some(v => v != null) ? ' Automatisch aus den Zutaten berechnet.' : ''}</p>
    ${info.ignored.length ? `<p class="small flag">Ohne ignorierte Zutaten: ${esc(info.ignored.join(', '))}</p>` : ''}${info.estimated.length ? `<p class="small flag">≈ Geschätzt: ${esc(info.estimated.join(' · '))}</p>` : ''}
    ${info.why.length && info.auto.includes(null) ? `<p class="small warn">Nicht vollständig berechenbar: ${esc(info.why.slice(0, 4).join(' · '))}${info.why.length > 4 ? ' …' : ''}</p>` : ''}`;
}
function removeRecipe(id) {
  const r = byId.get(id); if (!r) return;
  if (!confirm(`„${r.name}“ aus Bibliothek und Planung löschen? Bereits abgehakte Mahlzeiten bleiben in der Tagesbilanz.`)) return;
  if (r.builtIn) { state.removed = [...new Set([...(state.removed || []), id])]; delete state.edits[id]; }
  else state.own = state.own.filter(o => o.id !== id);
  state.favorites = state.favorites.filter(x => x !== id);
  if (state.fixed === id) state.fixed = null;
  for (const d of Object.values(state.days)) for (const m of Object.values(d.meals)) if (m.id === id) { m.id = null; delete m.trial; }
  const it = r.source && dFind(r.source.key); // entdecktes Rezept: Idee bleibt unter „Vielleicht“ erhalten
  if (it && it.recipeId === id) { it.recipeId = null; it.status = 'maybe'; }
  persist(); $('#recipeDialog').close(); render(); toast(`„${r.name}“ gelöscht.`);
}

/* ---------- Rezept-Editor ---------- */
let draft = null;
function openEditor(id) {
  const r = id ? byId.get(id) : null;
  // 9.6: Mengen werden für das ganze Rezept (× Portionen) eingegeben und pro Portion gespeichert
  const sv = r && r.servings > 0 ? r.servings : 1, tot = a => Math.round(a * sv * 1000) / 1000;
  draft = r ? { id: r.id, builtIn: !!r.builtIn, name: r.name, type: FF.groupOf(r.type), minutes: r.minutes, steps: r.steps || '', servings: sv, items: r.items.map(x => ({ id: x.id, amount: tot(x.amount), unit: x.unit })), manual: (r.manual || [null, null, null, null]).slice(0, 4), labels: FF.tagsOf(r).join(', '), emoji: r.emoji || '', photo: r.photo || '' }
    : { id: null, builtIn: false, name: '', type: ui.kind !== 'all' ? ui.kind : 'm', minutes: 15, steps: '', servings: 1, items: [], manual: [null, null, null, null], labels: '', emoji: '', photo: '' };
  const dlg = $('#editorDialog');
  dlg.innerHTML = `<form id="editor-form"><div class="dlg-head"><h2 id="editor-title">${r ? 'Rezept bearbeiten' : 'Rezept erstellen'}</h2><button type="button" class="icon-btn" data-action="close-editor" aria-label="Schließen">✕</button></div>
    <div class="fgrid"><label class="field span2">Name<input name="name" required maxlength="80" value="${esc(draft.name)}" autocomplete="off"></label>
      <label class="field">Mahlzeit<select name="type">${Object.entries(FF.GROUPS).map(([v, t]) => `<option value="${v}" ${draft.type === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="field">Zeit (Minuten)<input name="minutes" type="number" inputmode="numeric" min="1" max="600" required value="${draft.minutes == null ? '' : draft.minutes}"></label>
      <label class="field">Rezept ergibt (Portionen)<input name="servings" id="ed-servings" type="number" inputmode="numeric" min="1" max="50" step="1" required value="${draft.servings}"></label></div>
    <fieldset><legend>Zutaten für das ganze Rezept</legend><div id="ed-items"></div>
      <label class="field">Zutat hinzufügen<input type="search" id="ed-find" placeholder="z. B. Hafer" autocomplete="off"></label><div id="ed-matches" class="matches"></div></fieldset>
    <label class="field">Zubereitung<textarea name="steps" rows="5" maxlength="6000" required>${esc(draft.steps)}</textarea></label>
    <fieldset><legend>Nährwerte pro Portion</legend><small class="muted" id="ed-auto"></small>
      <details ${draft.manual.some(v => v != null) ? 'open' : ''}><summary>Werte selbst festlegen (überschreibt die Berechnung)</summary><div class="fgrid four">${['Energie (kcal)', 'Protein (g)', 'Kohlenhydrate (g)', 'Fett (g)'].map((l, j) => `<label class="field">${l}<input type="number" inputmode="decimal" min="0" step="any" name="nut${j}" value="${draft.manual[j] == null ? '' : draft.manual[j]}" placeholder="automatisch"></label>`).join('')}</div>
      <small class="muted">Leer lassen = automatisch. Ausgefüllte Felder gelten als „manuell“ und werden in der Rezeptansicht so gekennzeichnet.</small></details></fieldset>
    <fieldset><legend>Tags, Symbol und Bild</legend><div class="fgrid"><label class="field span2">Tags, mit Komma trennen<input name="labels" value="${esc(draft.labels)}" placeholder="Reis, nach dem Training"></label><label class="field">Symbol<input name="emoji" maxlength="16" value="${esc(draft.emoji)}" placeholder="🍲"></label></div>
      <div class="photo-row"><span id="ed-photo-preview"></span><label class="btn file-btn">Bild wählen<input type="file" id="ed-photo" accept="image/*" class="visually-hidden"></label><button type="button" data-action="ed-photo-remove">Bild entfernen</button></div><small class="muted" id="ed-photo-status" aria-live="polite"></small></fieldset>
    <div class="dlg-actions"><button type="button" data-action="close-editor">Abbrechen</button><button type="submit" class="primary" id="ed-submit">Rezept speichern</button></div></form>`;
  editorItems(); editorMatches(); editorPhoto(); editorAuto();
  if (!dlg.open) dlg.showModal();
  dlg.querySelector('[name=name]').focus();
}
function editorItems() {
  $('#ed-items').innerHTML = draft.items.length ? draft.items.map((x, ix) => { const i = imap.get(x.id), fam = family(x.id); return `<div class="ed-item"><span class="ed-name">${esc(i ? (i.emoji || '') + ' ' + FS.label(i) : x.id)}${i && i.status !== 'like' ? ' <span class="warn" title="' + esc(FF.STATUS[i.status]) + '">⚠</span>' : ''}
      ${fam.length > 1 ? `<select class="ed-variant" data-ed-variant="${ix}" aria-label="Produkt für ${esc(i ? i.name : '')} wählen">${fam.map(o => `<option value="${esc(o.id)}" ${o.id === x.id ? 'selected' : ''}>${esc(o.product ? FS.label(o) : o.name + ' (allgemein)')}</option>`).join('')}</select>` : ''}</span>
    <input type="number" inputmode="decimal" min="0.01" step="any" value="${x.amount}" data-ed-amount="${ix}" aria-label="Menge ${esc(i ? i.name : '')}" required>
    <select data-ed-unit="${ix}" aria-label="Einheit ${esc(i ? i.name : '')}">${FF.UNITS.map(u => `<option ${u === x.unit ? 'selected' : ''}>${u}</option>`).join('')}</select>
    <button type="button" class="icon-btn" data-action="ed-remove" data-ix="${ix}" aria-label="${esc(i ? i.name : 'Zutat')} entfernen">✕</button></div>`; }).join('') : '<p class="muted small">Noch keine Zutaten. Suche unten und füge sie hinzu.</p>';
}
function editorMatches() {
  const q = ($('#ed-find') || {}).value ? $('#ed-find').value.trim().toLowerCase() : '';
  const used = new Set(draft.items.map(x => x.id));
  const list = q ? state.ingredients.filter(i => !used.has(i.id) && (i.name + ' ' + (i.labels || []).join(' ') + ' ' + i.category + (i.product ? ' ' + i.product.brand + ' ' + i.product.barcode + ' ' + ((imap.get(i.parent) || {}).name || '') : '')).toLowerCase().includes(q)).slice(0, 10) : [];
  $('#ed-matches').innerHTML = list.map(i => `<button type="button" class="match" data-action="ed-add" data-id="${esc(i.id)}">+ ${esc(i.emoji || '')} ${esc(FS.label(i))}${i.product ? ` <small class="muted">Produkt · je 100 ${esc(i.product.ref.unit)}</small>` : ''}${i.status !== 'like' ? ` <small class="warn">${esc(FF.STATUS[i.status])}</small>` : ''}</button>`).join('') || (q ? '<p class="muted small">Keine passende Zutat. Neue Zutaten legst du unter „Zutaten“ an.</p>' : '');
}
function editorPhoto() {
  $('#ed-photo-preview').innerHTML = art({ photo: draft.photo, emoji: ($('#editor-form [name=emoji]') || {}).value || draft.emoji || '🍲' }, 'rart small');
  $('#ed-photo-status').textContent = draft.photo ? 'Eigenes Bild ausgewählt.' : 'Ohne Bild wird das Symbol angezeigt.';
}
function editorAuto() {
  const sv = Math.max(1, Number(($('#ed-servings') || {}).value) || draft.servings || 1);
  const items = draft.items.map(x => FF.normItem({ ...x, amount: Number(x.amount) / sv }));
  const info = FF.nutritionInfo(state, { items, manual: null }, imap), n = info.auto;
  const why = (info.why.length ? ' Fehlt: ' + info.why.join(' · ') + '.' : '') + (info.ignored.length ? ' Ohne ignorierte Zutaten: ' + info.ignored.join(', ') + '.' : '') + (info.estimated.length ? ' ≈ Geschätzt: ' + info.estimated.join(' · ') + '.' : '');
  $('#ed-auto').textContent = n.every(v => v == null) ? (draft.items.length ? 'Automatisch noch nicht berechenbar.' + why + ' Tipp: Umrechnung (Stück/EL/TL) oder Werte unter „Zutaten“ ergänzen.' : 'Füge Zutaten hinzu – die Werte pro Portion werden automatisch berechnet.')
    : `Automatisch pro Portion (Mengen ÷ ${sv}): ca. ${[[n[0], ' kcal'], [n[1], ' g Protein'], [n[2], ' g KH'], [n[3], ' g Fett']].map(([v, u]) => (v == null ? '?' : nf(v)) + u).join(' · ')}.${why}`;
}
function submitEditor(form) {
  const f = new FormData(form);
  const sv = Math.min(50, Math.max(1, Math.round(Number(f.get('servings')) || 1)));
  if (draft.items.some(x => !Number.isFinite(Number(x.amount)) || Number(x.amount) <= 0)) return toast('Bitte für jede Zutat eine Menge größer als 0 eintragen.');
  const items = draft.items.map(x => FF.normItem({ id: x.id, amount: Math.round(Number(x.amount) / sv * 1000) / 1000, unit: x.unit }));
  if (!items.length) return toast('Bitte mindestens eine Zutat hinzufügen.');
  const labels = FF.tagsFrom(f.get('labels'));
  const orig = draft.id ? byId.get(draft.id) : null, keep = orig ? { source: orig.source, devices: orig.devices, pending: orig.pending || [], draft: !!(orig.pending && orig.pending.length) } : {};
  const raw = { ...keep, servings: sv, id: draft.id || 'own-' + Date.now().toString(16) + '-' + Math.random().toString(16).slice(2, 10), name: String(f.get('name')).trim(), type: f.get('type'), steps: String(f.get('steps')).trim(), minutes: Number(f.get('minutes')), items,
    manual: [0, 1, 2, 3].map(j => f.get('nut' + j) === '' ? null : Number(f.get('nut' + j))), labels, emoji: String(f.get('emoji')).trim() || '🍲', photo: draft.photo };
  if (!raw.name || !raw.steps) return toast('Bitte Name und Zubereitung eintragen.');
  const r = FF.sanitizeRecipe(raw, new Set(state.ingredients.map(i => i.id)));
  if (!r) return toast('Das Rezept konnte nicht gespeichert werden. Bitte Eingaben prüfen.');
  const prevOwn = state.own.slice(), prevEdits = { ...state.edits };
  if (draft.builtIn) state.edits[r.id] = r;
  else { const ix = state.own.findIndex(o => o.id === r.id); if (ix >= 0) state.own[ix] = r; else state.own.push(r); }
  refresh(); FF.clean(state, catalog, today());
  if (!save()) { state.own = prevOwn; state.edits = prevEdits; refresh(); save(); return toast('Speicher voll – das Rezept wurde nicht gespeichert. Entferne das Bild oder exportiere eine Sicherung.'); }
  $('#editorDialog').close(); draft = null; render(); toast(`„${r.name}“ gespeichert.`);
  if ($('#recipeDialog').open) showRecipe(r.id);
}

/* ---------- Bilder ---------- */
function loadImage(file) {
  return new Promise((res, rej) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); res(im); }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('decode')); }; im.src = u; });
}
async function resizeImage(file, max, quality, square) {
  if (!file) throw new Error('Keine Datei gewählt.');
  if (file.type && !/^image\//.test(file.type)) throw new Error('Bitte eine Bilddatei wählen (JPG, PNG oder WebP).');
  if (file.size > 25 * 1024 * 1024) throw new Error('Die Datei ist größer als 25 MB. Bitte ein kleineres Bild wählen.');
  let src = null;
  try { src = window.createImageBitmap ? await createImageBitmap(file) : await loadImage(file); }
  catch (e) { try { src = await loadImage(file); } catch (e2) { throw new Error('Das Bild konnte nicht gelesen werden. Bitte JPG, PNG oder WebP verwenden.'); } }
  const w = src.width, h = src.height; let sx = 0, sy = 0, sw = w, sh = h;
  if (square) { const m = Math.min(w, h); sx = (w - m) / 2; sy = (h - m) / 2; sw = sh = m; }
  const scale = Math.min(1, max / Math.max(sw, sh)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(sw * scale)); c.height = Math.max(1, Math.round(sh * scale));
  const ctx = c.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
  if (src.close) src.close();
  const url = c.toDataURL('image/jpeg', quality);
  if (!FF.IMG_RE.test(url)) throw new Error('Das Bild konnte nicht umgewandelt werden.');
  return url;
}

/* ---------- Zutaten ---------- */
const PAGE = 8;
/* 9.6 · Zutaten mit Reitern: Bewerten · Alle · Makros fehlen · Doppelte (auch am Handy vollständig bedienbar) */
function kindOf(i) { return i.product ? 'Gescanntes Produkt' : FF.isBase(i.id) ? 'Standardzutat' : 'Eigene Zutat'; }
function missingList() {
  const used = new Set([...state.own, ...Object.values(state.edits)].flatMap(r => r.items.map(x => x.id)));
  const rank = i => (i.status === 'like' ? 0 : i.status === 'neutral' ? 1 : 2) - (used.has(i.id) ? 0.5 : 0);
  return state.ingredients.filter(i => i.status !== 'dislike' && !i.ignore && FF.missingFields(i).length).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'de'));
}
function pairKey(a, b) { return [a, b].sort().join('|'); }
/** Mögliche Dubletten und falsch abgelegte Scan-Makros. */
function dupeItems() {
  const ok = new Set(state.dupeOk || []), out = [], seen = new Set();
  const add = (type, a, b, extra) => { const k = pairKey(a, b); if (ok.has(k) || seen.has(k)) return; seen.add(k); out.push({ type, a, b, key: k, ...extra }); };
  for (const m of FS.misplaced(state.ingredients)) add('moved', m.from, m.to, { product: m.product });
  for (const p of state.ingredients) if (p.product && p.parent && imap.get(p.parent)) add('parent', p.parent, p.id);
  const generics = state.ingredients.filter(i => !i.product);
  for (const p of state.ingredients) if (p.product && !p.parent) { const g = generics.find(x => FS.nameMatch(x.name, p.name) === 2); if (g) add('name', g.id, p.id); }
  const byStem = new Map();
  for (const g of generics) { const k = FS.wordsOf(g.name).replace(/(en|n|s|e)$/, ''); if (byStem.has(k)) add('same', byStem.get(k), g.id); else byStem.set(k, g.id); }
  return out;
}
function ingTabs() {
  const used = new Set([...state.own, ...Object.values(state.edits)].flatMap(r => r.items.map(x => x.id)));
  const miss = missingList().filter(i => i.status === 'like' || i.status === 'neutral' || used.has(i.id)).length, dup = dupeItems().length;
  return `<div class="tabs" role="tablist" aria-label="Zutaten-Ansicht">${[['rate', 'Bewerten'], ['all', 'Alle'], ['missing', 'Makros fehlen' + (miss ? ` <b class="count">${miss}</b>` : '')], ['dupes', 'Doppelte' + (dup ? ` <b class="count">${dup}</b>` : '')]]
    .map(([v, t]) => `<button type="button" role="tab" data-action="itab" data-v="${v}" aria-selected="${ui.itab === v}">${t}</button>`).join('')}</div>`;
}
function ingredientsView() {
  if (!['rate', 'all', 'missing', 'dupes'].includes(ui.itab)) ui.itab = state.onboarded ? 'all' : 'rate';
  const body = { rate: rateTab, all: allTab, missing: missingTab, dupes: dupesTab }[ui.itab]();
  return `<div class="page-head"><div><button type="button" class="link back" data-tab="settings">← Einstellungen</button><h1>Zutaten</h1></div>
    <div class="head-btns"><button type="button" class="primary" data-action="scan-open"><svg aria-hidden="true"><use href="#i-scan"/></svg>Barcode</button><button type="button" data-action="label-open">📷 Etikett</button></div></div>
  ${ingTabs()}${body}`;
}
function rateTab() {
  const all = state.ingredients, unknown = all.filter(i => i.status === 'unknown'), next = unknown[0], done = all.length - unknown.length;
  return `<section class="panel swipe-panel">
    <div class="row"><span>${done} von ${all.length} bewertet</span><button type="button" class="small" data-action="undo" ${state.history.length ? '' : 'disabled'}>↶ Rückgängig</button></div>
    <progress max="${all.length}" value="${done}" aria-label="Bewertungsfortschritt"></progress>
    <div class="swipe" id="swipe" ${next ? `data-id="${esc(next.id)}"` : ''}>${next ? `<span class="chip">${esc(next.category)}</span><span class="illustration" aria-hidden="true">${esc(next.emoji || '✳')}</span><h2>${esc(next.name)}</h2><p class="muted">Kommt das auf deinen Teller?</p>` : '<span class="illustration" aria-hidden="true">✓</span><h2>Alles bewertet</h2><p class="muted">Bewertungen änderst du unter „Alle“.</p>'}</div>
    ${next ? `<div class="actions"><button type="button" data-action="rate" data-v="dislike">✕ Nein</button><button type="button" data-action="rate" data-v="neutral">– Neutral</button><button type="button" class="primary" data-action="rate" data-v="like">♡ Mag ich</button></div>` : ''}
    <p class="muted small">Wischen: rechts = mag ich, links = mag ich nicht. Neutral gilt nur für die Probiermahlzeit am Samstag.</p>
    ${!state.onboarded ? '<button type="button" class="primary wide" data-action="finish">Weiter zum Plan →</button>' : ''}</section>`;
}
function allTab() {
  const cats = ['Alle', ...new Set([...FF.CATEGORIES, ...state.ingredients.map(i => i.category)])];
  return `<div class="filters compact"><input type="search" class="grow" data-input="iq" value="${esc(ui.iq)}" placeholder="Suchen: Name, Marke, Barcode" aria-label="Zutaten suchen">
      <select data-change="ifilter" aria-label="Nach Bewertung filtern">${[['all', 'Alle Bewertungen'], ...Object.entries(FF.STATUS), ['products', 'Gescannte Produkte']].map(([v, t]) => `<option value="${v}" ${ui.ifilter === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <select data-change="icat-sel" aria-label="Kategorie">${cats.map(c => `<option ${c === ui.icat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
    <div id="ing-list">${ingredientList()}</div>
    <details class="add panel"><summary>+ Eigene Zutat anlegen</summary><form id="add-ing" class="filters"><input name="name" class="grow" required maxlength="60" placeholder="Name der Zutat" aria-label="Name der neuen Zutat"><select name="category" aria-label="Kategorie">${FF.CATEGORIES.map(c => `<option>${c}</option>`).join('')}</select><button class="primary">Anlegen</button></form></details>`;
}
function missBadge(i) { const m = FF.missingFields(i); return m.length ? `<span class="miss">fehlt: ${esc(m.join(', '))}</span>` : ''; }
function fillButtons(i) {
  return `<div class="row-btns tight"><button type="button" class="small primary" data-action="scan-for" data-id="${esc(i.id)}"><svg aria-hidden="true" width="16" height="16"><use href="#i-scan"/></svg>Barcode</button><button type="button" class="small" data-action="label-for" data-id="${esc(i.id)}">📷 Etikett</button><button type="button" class="small" data-action="values-for" data-id="${esc(i.id)}">✎ Eintippen</button></div>`;
}
function missingTab() {
  const ign = state.ingredients.filter(i => i.ignore);
  const viewSeg = ign.length || ui.missView === 'ignored' ? seg([['open', 'Offen'], ['ignored', `Ignoriert (${ign.length})`]], ui.missView === 'ignored' ? 'ignored' : 'open', 'miss-view') : '';
  if (ui.missView === 'ignored') return viewSeg + (ign.length ? `<p class="muted small">Diese Zutaten zählen bei der Makroberechnung nicht mit. Sie bleiben in Rezepten und auf der Einkaufsliste; Rezeptwerte sind dann als „ohne ignorierte Zutaten“ gekennzeichnet.</p><div class="mlist">${ign.map(i => `<div class="mitem"><div class="mitem-top"><span class="iemoji" aria-hidden="true">${esc(i.emoji || '✳')}</span><span class="grow"><strong>${esc(i.name)}</strong><small class="muted">${esc(i.category)}${FF.missingFields(i).length ? ' · Werte fehlen weiterhin (nicht als 0 gespeichert)' : ''}</small></span></div><div class="row-btns tight"><button type="button" class="small primary" data-action="ign-off" data-id="${esc(i.id)}">Wieder berücksichtigen</button></div></div>`).join('')}</div>` : '<div class="panel empty-state"><p>Keine ignorierten Zutaten.</p></div>');
  const all = missingList(), used = new Set([...state.own, ...Object.values(state.edits)].flatMap(r => r.items.map(x => x.id)));
  const list = ui.missAll ? all : all.filter(i => i.status === 'like' || i.status === 'neutral' || used.has(i.id)), hidden = all.length - list.length;
  if (!all.length) return '<div class="panel empty-state"><p>✓ Alle Zutaten (außer abgelehnten) haben vollständige Nährwerte.</p></div>';
  const toggle = hidden ? `<button type="button" class="link" data-action="miss-all">+ ${plural(hidden, 'unbewertete Zutat', 'unbewertete Zutaten')} anzeigen</button>` : ui.missAll ? '<button type="button" class="link" data-action="miss-all">Nur freigegebene und genutzte anzeigen</button>' : '';
  if (!list.length) return `<div class="panel empty-state"><p>✓ Alle freigegebenen und in Rezepten genutzten Zutaten haben Nährwerte.</p>${toggle}</div>`;
  return viewSeg + `<p class="muted small">${plural(list.length, 'Zutat', 'Zutaten')} mit fehlenden Angaben – freigegebene und in Rezepten genutzte zuerst. Ein eingetragener Wert 0 zählt als vorhanden.</p>
    <div class="mlist">${list.map(i => `<div class="mitem"><div class="mitem-top"><span class="iemoji" aria-hidden="true">${esc(i.emoji || '✳')}</span><span class="grow"><strong>${esc(FS.label(i))}</strong><small class="muted">${esc(kindOf(i))} · ${esc(FF.STATUS[i.status])}</small></span></div>${missBadge(i)}${fillButtons(i)}<button type="button" class="link small ign" data-action="ign-on" data-id="${esc(i.id)}">Bei Makroberechnung ignorieren</button></div>`).join('')}</div>${toggle}`;
}
function dupesTab() {
  const list = dupeItems();
  if (!list.length) return '<div class="panel empty-state"><p>Keine möglichen Doppelungen gefunden.</p><p class="small">Zwei beliebige Zutaten führst du über „Alle“ → Zutat öffnen → „Zusammenführen…“ zusammen.</p></div>';
  const nm = id => esc(FS.label(imap.get(id) || { name: id }));
  return `<p class="muted small">Vorschläge – nichts passiert ohne deine Bestätigung.</p><div class="mlist">${list.map(d => d.type === 'moved'
    ? `<div class="mitem"><p><b>Falsch abgelegt?</b> Die Makros von „${esc(d.product)}“ stecken in „${nm(d.a)}“. Passender wäre „${nm(d.b)}“${FF.hasNutrition(imap.get(d.b)) ? ' (bisher nur Standardwerte)' : ' (noch ohne Makros)'}.</p><div class="row-btns tight"><button type="button" class="small primary" data-action="move-scan" data-a="${esc(d.a)}" data-b="${esc(d.b)}">Nach „${nm(d.b)}“ verschieben</button><button type="button" class="small" data-action="dupe-ok" data-key="${esc(d.key)}" data-keep="${esc(d.a)}">Passt so</button></div></div>`
    : `<div class="mitem"><p>„${nm(d.a)}“ und „${nm(d.b)}“ ${d.type === 'parent' ? '– Produkt ist dieser Zutat zugeordnet' : d.type === 'name' ? '– gleicher Name' : '– fast gleicher Name'}.</p><div class="row-btns tight"><button type="button" class="small primary" data-action="merge-open" data-a="${esc(d.a)}" data-b="${esc(d.b)}">Zusammenführen…</button><button type="button" class="small" data-action="dupe-ok" data-key="${esc(d.key)}">Kein Duplikat</button></div></div>`).join('')}</div>`;
}
function ingredientList() {
  const q = ui.iq.trim().toLowerCase();
  const searchText = i => { const p = FS.info(i); return `${i.name} ${i.category} ${(i.labels || []).join(' ')} ${(i.barcodes || []).join(' ')}${p ? ' ' + p.brand + ' ' + (p.name || '') + ' ' + p.barcode + ' ' + ((imap.get(i.parent) || {}).name || '') : ''}`.toLowerCase(); };
  const list = state.ingredients.filter(i => (ui.ifilter === 'all' || (ui.ifilter === 'products' ? !!FS.info(i) : i.status === ui.ifilter)) && (ui.icat === 'Alle' || i.category === ui.icat) && (!q || searchText(i).includes(q)));
  const pages = Math.max(1, Math.ceil(list.length / PAGE)); ui.ipage = Math.min(Math.max(0, ui.ipage), pages - 1);
  if (!list.length) return '<p class="muted">Keine Zutaten gefunden.</p>';
  return '<div class="pantry">' + list.slice(ui.ipage * PAGE, ui.ipage * PAGE + PAGE).map(ingredientCard).join('') + '</div>'
    + `<div class="pager"><button type="button" data-action="ipage" data-n="-1" ${ui.ipage === 0 ? 'disabled' : ''} aria-label="Vorherige Seite">←</button><span>${ui.ipage + 1} / ${pages} · ${list.length} Zutaten</span><button type="button" data-action="ipage" data-n="1" ${ui.ipage >= pages - 1 ? 'disabled' : ''} aria-label="Nächste Seite">→</button></div>`;
}
function ingredientCard(i) {
  const cats = [...new Set([...FF.CATEGORIES, i.category])], u = i.units || {}, ref = FF.refOf(i).unit;
  const uses = FS.usage(state, i.id).length;
  return `<div class="icard${i.product ? ' is-product' : ''}"><div class="icard-top">${i.product ? productThumb(i) : `<span class="iemoji" aria-hidden="true">${esc(i.emoji || '✳')}</span>`}<strong>${esc(i.name)}</strong>
      <select class="status-sel st-${i.status}" data-change="istatus" data-id="${esc(i.id)}" aria-label="Bewertung ${esc(i.name)}">${Object.entries(FF.STATUS).map(([v, t]) => `<option value="${v}" ${i.status === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    ${i.product ? productInfo(i) : (i.scan ? scanInfo(i) : baseInfo(i)) + productsOf(i)}${i.ignore ? '<span class="miss flag-b">bei Makroberechnung ignoriert</span>' : missBadge(i)}
    <details class="more"><summary>Bearbeiten${uses ? ` · in ${plural(uses, 'Rezept', 'Rezepten')}` : ''}</summary>
      <div class="fgrid"><label class="field">Kategorie<select data-change="icategory" data-id="${esc(i.id)}">${cats.map(c => `<option ${c === i.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
      <label class="field">Tags<input data-change="ilabels" data-id="${esc(i.id)}" value="${esc((i.labels || []).join(', '))}" placeholder="mit Komma trennen"></label>
      ${i.product ? `<label class="field span2">Passende Zutat<select data-change="iparent" data-id="${esc(i.id)}">${parentOptions(i.parent)}</select></label>` : ''}</div>
      <p class="small muted units-head">Umrechnung für Rezepte (Stück nur mit Angabe)</p>
      <div class="units">${(() => { const d = FF.densityOf({ ...i, units: {} }), ph = k => {
        if (k === 'ml') return d ? '≈ ' + nf(d.v) + ' geschätzt' : 'fehlt';
        if (k === 'EL' || k === 'TL') { const ml = FF.SPOON_ML[k]; return ref === 'ml' ? String(ml) : d ? '≈ ' + nf(Math.round(ml * d.v * 10) / 10) : 'fehlt'; }
        return '–'; };
        return [['Stück', '1 Stück'], ['EL', '1 EL'], ['TL', '1 TL'], ['ml', '1 ml wiegt']].map(([k, l]) => `<label class="field">${l}<span class="unit-in"><input type="number" inputmode="decimal" min="0" step="any" data-change="iunit" data-id="${esc(i.id)}" data-k="${k}" value="${u[k] == null ? '' : u[k]}" placeholder="${ph(k)}"><small>${k === 'ml' ? 'g' : ref}</small></span></label>`).join(''); })()}</div>
      <p class="small muted">Leer = Standard: 1 EL = 15 ml, 1 TL = 5 ml${ref === 'g' ? `, umgerechnet über die Dichte${FF.densityOf({ ...i, units: {} }) ? ` (geschätzt ${nf(FF.densityOf({ ...i, units: {} }).v)} g/ml, ${esc(FF.densityOf({ ...i, units: {} }).kind)})` : ' – für diese Zutat fehlt eine Dichte, bitte „1 ml wiegt“ eintragen'}` : ''}. Eigene Angaben gelten als genau.</p>
      <button type="button" class="small" data-action="${i.ignore ? 'ign-off' : 'ign-on'}" data-id="${esc(i.id)}">${i.ignore ? 'Bei Makros wieder berücksichtigen' : 'Bei Makroberechnung ignorieren'}</button>
      <div class="row-btns tight">${FS.info(i) ? `<button type="button" class="small" data-action="scan-edit" data-id="${esc(i.id)}">Werte bearbeiten</button>` : `<button type="button" class="small" data-action="values-for" data-id="${esc(i.id)}">Werte eintragen</button>`}
        <button type="button" class="small" data-action="scan-for" data-id="${esc(i.id)}">Barcode zuordnen</button>
        <button type="button" class="small" data-action="merge-open" data-a="${esc(i.id)}">Zusammenführen…</button>
        ${i.product || String(i.id).startsWith('custom-') ? `<button type="button" class="danger small" data-action="idelete" data-id="${esc(i.id)}">Löschen</button>` : ''}</div>
    </details></div>`;
}
function rate(id, value) {
  const i = state.ingredients.find(x => x.id === id); if (!i) return;
  state.history.push({ id, previous: i.status }); if (state.history.length > 200) state.history.shift();
  i.status = value; afterIngredientChange();
}
function afterIngredientChange() { refresh(); FF.clean(state, catalog, today()); persist(); render(); }
function bindSwipe() {
  const card = $('#swipe'); if (!card || !card.dataset.id) return;
  let start = null;
  card.onpointerdown = e => { start = { x: e.clientX, y: e.clientY }; card.setPointerCapture(e.pointerId); };
  card.onpointermove = e => { if (!start) return; const dx = e.clientX - start.x; card.style.transform = `translateX(${Math.max(-110, Math.min(110, dx))}px) rotate(${dx / 30}deg)`; card.dataset.hint = dx > 40 ? 'like' : dx < -40 ? 'dislike' : ''; };
  const end = e => { if (!start) return; const dx = e.clientX - start.x, dy = e.clientY - start.y; start = null; card.style.transform = ''; card.dataset.hint = ''; if (Math.abs(dx) > 75 && Math.abs(dx) > Math.abs(dy)) rate(card.dataset.id, dx > 0 ? 'like' : 'dislike'); };
  card.onpointerup = end; card.onpointercancel = () => { start = null; card.style.transform = ''; card.dataset.hint = ''; };
}

/* ---------- Sport & Verlauf ---------- */
function weightChart() {
  const rows = Object.entries(state.weights).sort(([a], [b]) => a.localeCompare(b));
  if (!rows.length) return '<p class="muted">Trage deine erste Messung ein. Mit weiteren Messungen entsteht dein Verlauf.</p>';
  const ts = rows.map(([d]) => FF.parse(d).getTime()), kg = rows.map(r => r[1]), lo = Math.min(...kg) - .5, hi = Math.max(...kg) + .5;
  const x = i => 40 + 510 * (ts[i] - ts[0]) / Math.max(1, ts[ts.length - 1] - ts[0]), y = v => 125 - 105 * (v - lo) / (hi - lo);
  const avg = i => { const s = kg.slice(Math.max(0, i - 2), i + 1); return s.reduce((a, b) => a + b) / s.length; };
  const line = fn => rows.map((_, i) => x(i).toFixed(1) + ',' + y(fn(i)).toFixed(1)).join(' ');
  return `<svg class="chart" viewBox="0 0 590 150" role="img" aria-label="Gewichtsverlauf von ${nf(kg[0])} bis ${nf(kg[kg.length - 1])} Kilogramm">
    <text x="4" y="${y(hi - .5) + 4}" class="ch-label">${nf(+(hi - .5).toFixed(1))}</text><text x="4" y="${y(lo + .5) + 4}" class="ch-label">${nf(+(lo + .5).toFixed(1))}</text>
    <polyline class="ch-raw" points="${line(i => kg[i])}"/><polyline class="ch-avg" points="${line(avg)}"/>
    ${rows.map(([d, v], i) => `<circle class="ch-dot" cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="4"><title>${dLong(d)} · ${nf(v)} kg</title></circle>`).join('')}</svg>
    <p class="muted small"><span class="key key-raw"></span>Einzelmessung · <span class="key key-avg"></span>Mittel der letzten drei Messungen · aktuell ${nf(+avg(rows.length - 1).toFixed(1))} kg</p>
    <details><summary>Messwerte (${rows.length})</summary>${rows.slice().reverse().map(([d, v]) => `<div class="logrow"><span>${dLong(d)} · <strong>${nf(v)} kg</strong></span><button type="button" class="small" data-action="weight-del" data-date="${d}" aria-label="Messung vom ${dLong(d)} entfernen">Entfernen</button></div>`).join('')}</details>`;
}
/** 9.5: „Sport“ entfällt; das Gewicht steht jetzt in den Einstellungen. */
function weightPanel() {
  return `<section class="panel" id="set-weight"><h2>Gewicht</h2>${weightChart()}
    <form id="weigh" class="filters"><label class="field">Datum<input required name="date" type="date" max="${today()}" value="${today()}"></label><label class="field">Gewicht (kg)<input required name="kg" type="number" inputmode="decimal" step=".1" min="35" max="250"></label><button class="primary">Messung speichern</button></form>
    <p class="muted small">Gleiches Datum ersetzt die Messung. Wiege dich möglichst unter ähnlichen Bedingungen.</p></section>`;
}

/* ---------- Einkauf ---------- */
function shopRange() { if (!ui.shopManual) { const ds = FF.weekDates(ui.week); ui.shopFrom = ds[0]; ui.shopTo = ds[6]; } return [ui.shopFrom, ui.shopTo]; }
function shoppingView() {
  const [from, to] = shopRange(), rows = from <= to ? FF.shopping(state, catalog, from, to) : [];
  const groups = new Map(); for (const r of rows) { if (!groups.has(r.category)) groups.set(r.category, []); groups.get(r.category).push(r); }
  return `<div class="page-head"><div><h1>Einkaufsliste</h1><p class="muted">${dShort(from)} – ${dShort(to)}</p></div>${rows.length ? '<button type="button" data-action="shop-download">Herunterladen ↓</button>' : ''}</div>
  <section class="panel"><div class="filters"><label class="field">Von<input type="date" value="${from}" data-change="shop-from"></label><label class="field">Bis<input type="date" value="${to}" data-change="shop-to"></label><button type="button" data-action="shop-week">Angezeigte Planwoche</button></div>
    ${from > to ? '<p class="warn">Bitte ein Enddatum nach dem Startdatum wählen.</p>' : ''}
    ${rows.length ? [...groups].map(([cat, list]) => `<h3 class="shop-cat">${esc(cat)}</h3>${list.map(r => { const key = `${from}:${to}:${r.id}`; return `<label class="shop-row"><input type="checkbox" data-change="shop-check" data-key="${esc(key)}" ${state.checked[key] ? 'checked' : ''}><span>${esc(r.emoji || '')} ${esc(r.name)}</span><b>${esc(FF.amountText(r.amounts))}</b></label>`; }).join('')}`).join('')
      : (from <= to ? '<p class="muted">Keine geplanten Zutaten in diesem Zeitraum. Öffne den Plan, damit freie Mahlzeiten ab heute gefüllt werden.</p>' : '')}
    <p class="muted small">Summiert Rezeptmengen × Portionen, inklusive vorgekochter Abendessen. Unterschiedliche Einheiten werden getrennt aufgeführt, Packungsgrößen nicht berücksichtigt. Ausgelassene Tage zählen nicht.</p></section>`;
}

/* ---------- Einstellungen ---------- */
function settingsView() {
  const s = state.settings, p = state.profile || {};
  if (!ui.pattern) ui.pattern = Array.isArray(state.trainingPattern) ? state.trainingPattern.slice() : [true, true, true, true, true, true, true];
  const saved = Array.isArray(state.trainingPattern) ? state.trainingPattern : [true, true, true, true, true, true, true];
  const dirty = ui.pattern.some((v, i) => v !== saved[i]);
  const field = (k, label, min, max, step) => `<label class="field">${label}<input required type="number" inputmode="decimal" name="${k}" min="${min}" max="${max}" step="${step}" value="${esc(p[k] == null ? '' : p[k])}"></label>`;
  const select = (k, label, options, value) => `<label class="field">${label}<select name="${k}">${Object.entries(options).map(([v, t]) => `<option value="${v}" ${String(value) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const bytes = (() => { try { return (localStorage.getItem(KEY) || '').length * 2; } catch (e) { return 0; } })();
  const liked = state.ingredients.filter(i => i.status === 'like').length;
  return `<div class="page-head"><h1>Einstellungen</h1></div>
  <section class="panel" id="set-ingredients"><h2>Zutaten &amp; Barcode</h2><p class="muted">${liked} von ${state.ingredients.length} Zutaten freigegeben. Hier bewertest du Zutaten, scannst Produkte und führst doppelte zusammen.</p>
    <div class="filters"><button type="button" class="primary" data-tab="ingredients">Zutaten verwalten</button><button type="button" data-action="scan-open"><svg aria-hidden="true" width="18" height="18"><use href="#i-scan"/></svg>Barcode scannen</button></div></section>
  ${weightPanel()}
  <section class="panel" id="set-avatar"><h2>Profilbild</h2><div class="avatar-edit"><span class="avatar avatar-xl">${avatarInner()}</span><div class="stack">
    <label class="btn primary file-btn">${state.avatar ? 'Bild ersetzen' : 'Bild auswählen'}<input type="file" accept="image/*" data-change="avatar-file" class="visually-hidden"></label>
    ${state.avatar ? '<button type="button" data-action="avatar-remove">Bild entfernen</button>' : ''}
    <small class="muted">Wird verkleinert, nur in diesem Browser gespeichert und in die Sicherung übernommen.</small></div></div></section>
  <section class="panel"><h2>Darstellung</h2><div class="filters"><label class="field">Design<select data-change="skin">${Object.entries({ original: 'FoodFlow Original', coast: 'Küste · Blau & Sand', berry: 'Beere · Pflaume & Rosé' }).map(([v, n]) => `<option value="${v}" ${(state.skin || 'original') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="field">Ansicht<select data-change="mode"><option value="dark">Dunkel</option><option value="light" ${state.mode === 'light' ? 'selected' : ''}>Hell</option></select></label></div></section>
  <section class="panel" id="set-training"><h2>Trainingsrhythmus</h2><p class="muted">Wiederkehrende Trainings- und Ruhetage. Tippe auf einen Tag zum Umschalten.</p>
    <div class="pattern">${ui.pattern.map((t, i) => `<button type="button" data-action="pattern" data-i="${i}" aria-pressed="${t}" aria-label="${WD_LONG[i]}: ${t ? 'Trainingstag' : 'Ruhetag'}"><b>${WD[i]}</b><small>${t ? 'Training' : 'Ruhe'}</small></button>`).join('')}</div>
    <div class="row"><button type="button" class="primary" data-action="pattern-save" ${dirty ? '' : 'disabled'}>Muster speichern</button><small class="${dirty ? 'warn' : 'muted'}">${dirty ? 'Nicht gespeicherte Änderungen' : 'Gespeichert'}</small></div>
    <p class="muted small">Gilt ab heute für alle Tage ohne individuelle Ausnahme. Vergangene Tage bleiben unverändert.</p></section>
  <section class="panel"><h2>Ernährungsprofil</h2><form id="profile" class="fgrid">${field('h', 'Größe (cm)', 120, 230, 1)}${field('w', 'Gewicht (kg)', 35, 250, .1)}${field('age', 'Alter (Jahre)', 18, 100, 1)}
    ${select('sex', 'Formelvariante', { 5: 'Männlich', '-161': 'Weiblich' }, p.sex == null ? 5 : p.sex)}${select('pal', 'Bewegung im Alltag', { 1.4: 'Wenig aktiv', 1.6: 'Moderat aktiv', 1.8: 'Sehr aktiv' }, p.pal == null ? 1.6 : p.pal)}${select('phase', 'Saison', { winter: 'Winteraufbau', summer: 'Sommer', maintain: 'Erhaltung' }, s.phase)}
    <button class="primary span-all">Profil speichern und Ziele berechnen</button></form>
    <p class="muted small">Ruheenergie nach Mifflin-St Jeor × Aktivitätsfaktor; Protein 1,6 g/kg, Fett 30 % der Energie, Rest Kohlenhydrate. Winteraufbau startet mit einem anpassbaren Zuschlag von 150 kcal. Ergebnis ist ein Näherungswert. <a href="https://pubmed.ncbi.nlm.nih.gov/2305711/" target="_blank" rel="noopener">Originalstudie</a></p></section>
  <section class="panel" id="set-goals"><h2>Tagesziele · Trainingstag</h2><p class="muted small">Ruhetage: 200 kcal weniger. Alle Werte sind Orientierungswerte und individuell einstellbar.</p>
    ${[['kcal', 'Energie', 'kcal', 1600, 4500, 50], ['p', 'Protein', 'g', 60, 240, 5], ['c', 'Kohlenhydrate', 'g', 100, 650, 5], ['f', 'Fett', 'g', 40, 150, 5]].map(([k, t, u, min, max, step]) => `<div class="slider"><label for="goal-${k}">${t}<b id="value-${k}">${nf(s[k])} ${u}</b></label><input type="range" id="goal-${k}" data-input="goal" data-k="${k}" data-u="${u}" min="${min}" max="${max}" step="${step}" value="${s[k]}"></div>`).join('')}
    <p id="macro-energy" class="muted small">Energie aus Makros: ${nf(s.p * 4 + s.c * 4 + s.f * 9)} kcal</p></section>
  <section class="panel" id="set-backup"><h2>Datensicherung</h2><p class="muted">Deine Daten bleiben lokal in diesem Browser – kein Konto, keine automatische Synchronisierung. Belegt: ca. ${nf(Math.round(bytes / 1024))} KB (Browser-Grenze meist rund 5 MB).</p>
    <div class="filters"><button type="button" data-action="export">Sicherung exportieren ↓</button><label class="btn file-btn">Sicherung importieren<input type="file" accept="application/json,.json" data-change="import-file" class="visually-hidden"></label></div>
    <p class="muted small">Der Import ersetzt den aktuellen Stand nach Bestätigung. Auch Sicherungen älterer FoodFlow-Versionen werden übernommen.</p></section>
  <p class="muted small center">FoodFlow ${APP_VERSION}</p>`;
}

/* ---------- Theme & Avatar ---------- */
function applyTheme() {
  const r = document.documentElement; r.dataset.skin = state.skin || 'original'; r.dataset.mode = state.mode || 'dark';
  const meta = $('meta[name=theme-color]'); if (meta) meta.content = getComputedStyle(r).getPropertyValue('--bg').trim() || '#101514';
}
function avatarInner() { return state.avatar && FF.IMG_RE.test(state.avatar) ? `<img src="${state.avatar}" alt="">` : '<svg aria-hidden="true"><use href="#i-user"/></svg>'; }
function renderAvatar() { $('#avatar').innerHTML = avatarInner(); }

/* ---------- Import / Export ---------- */
function download(name, text, type) { const url = URL.createObjectURL(new Blob([text], { type })), a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500); }
async function importFile(file) {
  if (!file) return;
  try {
    if (file.size > 30 * 1024 * 1024) throw new FF.DataError('Die Datei ist zu groß für eine FoodFlow-Sicherung.');
    let raw; try { raw = JSON.parse(await file.text()); } catch (e) { throw new FF.DataError('Die Datei ist keine gültige JSON-Datei.'); }
    const next = FF.migrate(raw);
    const liked = next.ingredients.filter(i => i.status === 'like').length, own = next.own.length, eaten = Object.keys(next.eaten).length;
    if (!confirm(`Sicherung importieren?\n\n${liked} freigegebene Zutaten · ${own} eigene Rezepte · ${eaten} abgehakte Mahlzeiten\n\nDein aktueller Stand in diesem Browser wird ersetzt.`)) return;
    const prev = state, wasBlocked = blockSave; state = next; blockSave = false;
    if (!save()) { state = prev; blockSave = wasBlocked; throw new FF.DataError('Die Sicherung ist zu groß für den Browser-Speicher. Dein bisheriger Stand bleibt erhalten.'); }
    loadWarning = ''; ui.pattern = null; ui.tab = 'plan'; ui.plan = 'day'; render(); toast('Sicherung importiert.');
  } catch (e) { toast(e instanceof FF.DataError ? e.message + ' Deine Daten wurden nicht verändert.' : 'Import fehlgeschlagen. Deine Daten wurden nicht verändert.'); }
}

/* ---------- Aktionen (Klick) ---------- */
function dayOf(date) { return FF.ensureDay(state, date); }
const actions = {
  'cal-toggle': () => { ui.cal = !ui.cal; ui.calMonth = ui.day.slice(0, 7); render(); },
  'cal-month': el => { const [y, m] = (ui.calMonth || ui.day.slice(0, 7)).split('-').map(Number), d = new Date(y, m - 1 + Number(el.dataset.n), 1, 12); ui.calMonth = FF.fmt(d).slice(0, 7); render(); },
  'pick-day': el => { ui.day = el.dataset.date; ui.week = FF.mondayOf(ui.day); ui.cal = false; render(); },
  'edit-day': () => { ui.plan = 'edit'; ui.cal = false; render(); window.scrollTo(0, 0); },
  'edit-done': () => { ui.plan = 'day'; render(); window.scrollTo(0, 0); },
  'fill-slot': el => {
    const r = byId.get(el.dataset.id); if (!r) return;
    const k = FF.freeSlot(state, ui.day, r) || 's', m = dayOf(ui.day).meals[k];
    m.active = true; m.id = r.id; m.portions = 1; delete m.trial; persist(); render();
    toast(`„${r.name}“ als ${FF.MEALS[k]} eingeplant.`);
  },
  'slot-suggest': el => {
    const k = el.dataset.k, tag = k === 'n' ? 'Post-Workout' : 'Pre-Workout', d = dayOf(ui.day);
    const used = new Set(FF.MEAL_KEYS.map(x => d.meals[x] && d.meals[x].id).filter(Boolean));
    const pool = catalog.filter(r => FF.allowed(state, ui.day, k, r, imap) && !used.has(r.id));
    const pick = pool.find(r => FF.tagsOf(r).includes(tag)) || pool[0];
    if (!pick) return toast('Kein freigegebener Snack oder Shake. Gib unter Einstellungen › Zutaten z. B. Proteinpulver, Milch und Haferflocken frei.');
    d.meals[k].id = pick.id; d.meals[k].active = true; persist(); render(); toast(`„${pick.name}“ als ${FF.MEALS[k]} eingeplant – unter „Tag bearbeiten“ tauschbar.`);
  },
  recipe: el => showRecipe(el.dataset.id),
  'close-dialog': () => $('#recipeDialog').close(),
  eat: el => {
    const key = el.dataset.key, [date, k] = key.split(':');
    if (state.eaten[key]) delete state.eaten[key];
    else { const res = FF.resolve(state, byId, date, k), r = res.recipe; if (!r) return; state.eaten[key] = { name: r.name, portions: res.meal.portions, id: r.id, emoji: r.emoji || '' }; }
    persist(); render();
  },
  swap: el => { const k = el.dataset.k, id = FF.nextRecipe(state, catalog, ui.day, k); if (!id) return toast('Keine weitere freigegebene Alternative. Gib weitere Zutaten frei oder passe die Filter an.'); dayOf(ui.day).meals[k].id = id; persist(); render(); },
  portions: el => { const m = dayOf(ui.day).meals[el.dataset.k]; m.portions = Math.min(12, Math.max(.5, m.portions + Number(el.dataset.n))); persist(); render(); },
  'training-reset': () => { const d = dayOf(ui.day); delete d.trainingCustom; d.training = FF.patternTraining(state, ui.day); persist(); render(); },
  shelf: el => { ui.shelf = el.dataset.v; render(); },
  fav: el => { const id = el.dataset.id; state.favorites = state.favorites.includes(id) ? state.favorites.filter(x => x !== id) : [...state.favorites, id]; persist(); render(); if ($('#recipeDialog').open) showRecipe(id); },
  'new-recipe': () => openEditor(null),
  'edit-recipe': el => { const r = byId.get(el.dataset.id), it = r && r.source && dFind(r.source.key); if (it) { $('#recipeDialog').close(); openDiscEditor(it.key); } else openEditor(el.dataset.id); },
  'delete-recipe': el => removeRecipe(el.dataset.id),
  'restore-recipes': () => { state.removed = (state.removed || []).filter(id => !/^menu-/.test(id)); persist(); render(); toast('Standardrezepte wiederhergestellt.'); },
  'close-editor': () => { $('#editorDialog').close(); },
  'ed-add': el => { const ai = imap.get(el.dataset.id); draft.items.push({ id: el.dataset.id, amount: 100, unit: FF.refOf(ai).unit }); $('#ed-find').value = ''; editorItems(); editorMatches(); editorAuto(); const inputs = $$('[data-ed-amount]'); inputs[inputs.length - 1].focus(); inputs[inputs.length - 1].select(); },
  'ed-remove': el => { draft.items.splice(Number(el.dataset.ix), 1); editorItems(); editorMatches(); editorAuto(); },
  'ed-photo-remove': () => { draft.photo = ''; $('#ed-photo').value = ''; editorPhoto(); },
  rate: el => { const card = $('#swipe'); if (card && card.dataset.id) rate(card.dataset.id, el.dataset.v); },
  undo: () => { const h = state.history.pop(); if (!h) return; const i = state.ingredients.find(x => x.id === h.id); if (i) i.status = h.previous; afterIngredientChange(); },
  finish: () => { state.onboarded = true; persist(); go('plan'); },
  icat: el => { ui.icat = el.dataset.v; ui.ipage = 0; render(); },
  ipage: el => { ui.ipage += Number(el.dataset.n); $('#ing-list').innerHTML = ingredientList(); },
  idelete: el => {
    const id = el.dataset.id, i = state.ingredients.find(x => x.id === id); if (!i) return;
    const users = [...state.own, ...Object.values(state.edits)].filter(r => r.items.some(x => x.id === id));
    if (users.length) return toast(`„${i.name}“ wird noch in „${users[0].name}“ verwendet.`);
    if (!confirm(i.product ? `Produkt „${FS.label(i)}“ löschen? Es lässt sich jederzeit neu scannen.` : `Eigene Zutat „${i.name}“ löschen?`)) return;
    state.ingredients = state.ingredients.filter(x => x.id !== id); state.history = state.history.filter(h => h.id !== id);
    for (const p of state.ingredients) if (p.parent === id) delete p.parent; // Produkte bleiben, nur die Zuordnung entfällt
    persist(); render();
  },
  'weight-del': el => { delete state.weights[el.dataset.date]; persist(); render(); },
  'goto-settings': el => { go('settings'); const t = document.getElementById(el.dataset.anchor); if (t) t.scrollIntoView({ block: 'start' }); },
  'shop-week': () => { ui.shopManual = false; render(); },
  'shop-download': () => { const [from, to] = shopRange(); download(`foodflow-einkauf-${from}_${to}.txt`, `Einkaufsliste ${dLong(from)} – ${dLong(to)}\n\n` + FF.shopping(state, catalog, from, to).map(r => `${state.checked[`${from}:${to}:${r.id}`] ? '[x]' : '[ ]'} ${FF.amountText(r.amounts)} ${r.name}`).join('\n'), 'text/plain;charset=utf-8'); },
  pattern: el => { const i = Number(el.dataset.i); ui.pattern[i] = !ui.pattern[i]; render(); const b = $(`[data-action=pattern][data-i="${i}"]`); if (b) b.focus(); },
  'pattern-save': () => {
    const pattern = ui.pattern.slice(), t = today(); state.trainingPattern = pattern;
    for (const [date, d] of Object.entries(state.days)) if (date >= t && !d.trainingCustom) d.training = pattern[FF.weekday(date)];
    persist(); render(); toast('Trainingsrhythmus gespeichert.');
  },
  'avatar-remove': () => { const prev = state.avatar; delete state.avatar; if (!persist()) state.avatar = prev; render(); toast('Profilbild entfernt.'); },
  export: () => { download(`foodflow-sicherung-${today()}.json`, JSON.stringify({ ...state, exportedAt: new Date().toISOString(), app: 'FoodFlow ' + APP_VERSION }, null, 1), 'application/json'); }
};

/* ---------- Änderungen (change / input) ---------- */
const changes = {
  'meal-active': el => { const m = dayOf(ui.day).meals[el.dataset.k]; m.active = el.checked; persist(); render(); },
  'meal-pick': el => { const m = dayOf(ui.day).meals[el.dataset.k]; m.id = el.value || null; delete m.trial; persist(); render(); },
  portions: el => { const v = Number(String(el.value).replace(',', '.')); dayOf(ui.day).meals[el.dataset.k].portions = Math.min(12, Math.max(.5, Number.isFinite(v) && v > 0 ? Math.round(v * 2) / 2 : 1)); persist(); render(); },
  'day-flag': el => {
    const d = dayOf(ui.day), f = el.dataset.flag;
    if (el.checked) d[f] = true; else delete d[f];
    if (f === 'trial') d.meals.m.id = null; // neu wählen lassen (mit bzw. ohne neutrale Zutaten)
    persist(); render();
  },
  'day-training': el => { const d = dayOf(ui.day); d.training = el.checked; d.trainingCustom = el.checked !== FF.patternTraining(state, ui.day) ? true : undefined; if (!d.trainingCustom) delete d.trainingCustom; persist(); render(); },
  fixed: el => {
    const old = state.fixed, next = el.value || null, t = today(); state.fixed = next;
    for (const [date, d] of Object.entries(state.days)) if (date >= t && FF.weekday(date) < 5 && d.meals.b && (d.meals.b.id === old || !d.meals.b.id)) d.meals.b.id = next;
    refresh(); FF.clean(state, catalog, t); persist(); render();
  },
  rkind: el => { ui.kind = el.value; $('#recipe-grid').innerHTML = recipeGrid(); },
  rtag: el => { ui.rtag = el.value; $('#recipe-grid').innerHTML = recipeGrid(); },
  diet: el => { state.settings.diet = el.value; afterIngredientChange(); },
  maxtime: el => { state.settings.maxTime = Number(el.value); afterIngredientChange(); },
  ifilter: el => { ui.ifilter = el.value; ui.ipage = 0; $('#ing-list').innerHTML = ingredientList(); },
  istatus: el => { const i = state.ingredients.find(x => x.id === el.dataset.id); if (i) { i.status = el.value; afterIngredientChange(); } },
  icategory: el => { const i = state.ingredients.find(x => x.id === el.dataset.id); if (i) { i.category = el.value; persist(); render(); } },
  ilabels: el => { const i = state.ingredients.find(x => x.id === el.dataset.id); if (i) { i.labels = FF.tagsFrom(el.value); if (!i.labels.length) delete i.labels; persist(); } },
  'shop-from': el => { if (el.value) { ui.shopManual = true; ui.shopFrom = el.value; render(); } },
  'shop-to': el => { if (el.value) { ui.shopManual = true; ui.shopTo = el.value; render(); } },
  'shop-check': el => { if (el.checked) state.checked[el.dataset.key] = true; else delete state.checked[el.dataset.key]; persist(); },
  skin: el => { state.skin = el.value; persist(); applyTheme(); },
  mode: el => { state.mode = el.value; persist(); applyTheme(); },
  'avatar-file': async el => {
    const file = el.files[0]; el.value = ''; if (!file) return;
    try { const url = await resizeImage(file, 320, .82, true); const prev = state.avatar; state.avatar = url; if (!save()) { if (prev) state.avatar = prev; else delete state.avatar; save(); throw new Error('Speicher voll – das Profilbild konnte nicht gespeichert werden.'); } render(); toast('Profilbild gespeichert.'); }
    catch (e) { toast(e.message || 'Das Bild konnte nicht verarbeitet werden.'); }
  },
  'import-file': el => { const f = el.files[0]; el.value = ''; importFile(f); }
};
const inputs = {
  rq: el => { ui.rq = el.value; $('#recipe-grid').innerHTML = recipeGrid(); },
  iq: el => { ui.iq = el.value; ui.ipage = 0; $('#ing-list').innerHTML = ingredientList(); },
  goal: el => { const k = el.dataset.k; state.settings[k] = Number(el.value); $('#value-' + k).textContent = nf(el.value) + ' ' + el.dataset.u; const s = state.settings; $('#macro-energy').textContent = `Energie aus Makros: ${nf(s.p * 4 + s.c * 4 + s.f * 9)} kcal`; clearTimeout(inputs.t); inputs.t = setTimeout(persist, 250); }
};

document.addEventListener('click', e => {
  const tabEl = e.target.closest('[data-tab]');
  if (tabEl) { e.preventDefault(); if (tabEl.dataset.tab === 'plan') { ui.plan = 'day'; ui.cal = false; if (tabEl.classList.contains('brand') || ui.tab === 'plan') { ui.day = today(); ui.week = FF.mondayOf(ui.day); } } go(tabEl.dataset.tab); return; }
  const a = e.target.closest('[data-action]');
  if (a && !a.disabled && actions[a.dataset.action]) actions[a.dataset.action](a, e);
  for (const dlg of $$('dialog')) if (e.target === dlg && e.clientX + e.clientY > 0) { // Klick auf Hintergrund
    const b = dlg.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) dlg.close();
  }
});
document.addEventListener('change', e => { const el = e.target.closest('[data-change]'); if (el && changes[el.dataset.change]) changes[el.dataset.change](el, e); });
document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.input && inputs[el.dataset.input]) return inputs[el.dataset.input](el);
  if (!draft) return;
  if (el.id === 'ed-find') editorMatches();
  else if (el.id === 'ed-servings') editorAuto();
  else if (el.dataset.edAmount != null) { draft.items[Number(el.dataset.edAmount)].amount = Number(String(el.value).replace(',', '.')); editorAuto(); }
  else if (el.name === 'emoji') { draft.emoji = el.value; editorPhoto(); }
});
document.addEventListener('change', e => {
  const el = e.target; if (!draft) return;
  if (el.dataset.edUnit != null) { draft.items[Number(el.dataset.edUnit)].unit = el.value; editorAuto(); }
  if (el.dataset.edVariant != null) { draft.items[Number(el.dataset.edVariant)].id = el.value; editorItems(); editorAuto(); } // bewusste Produktwahl
  if (el.id === 'ed-photo') {
    const file = el.files[0]; if (!file) return; const btn = $('#ed-submit'); btn.disabled = true; $('#ed-photo-status').textContent = 'Bild wird verkleinert …';
    resizeImage(file, 640, .74, false).then(url => { if (draft) { draft.photo = url; editorPhoto(); } }).catch(err => { $('#ed-photo-status').textContent = err.message; }).finally(() => { btn.disabled = false; });
  }
});
document.addEventListener('submit', e => {
  const f = e.target;
  if (f.id === 'editor-form') { e.preventDefault(); submitEditor(f); }
  if (f.id === 'add-ing') {
    e.preventDefault(); const data = new FormData(f), name = String(data.get('name')).trim(); if (!name) return;
    if (state.ingredients.some(i => i.name.toLocaleLowerCase('de') === name.toLocaleLowerCase('de'))) return toast('Diese Zutat ist bereits vorhanden.');
    state.ingredients.push({ id: 'custom-' + Date.now().toString(36), name: name.slice(0, 60), category: String(data.get('category')), emoji: '✳', nutrition: [0, 0, 0, 0], status: 'unknown' });
    persist(); ui.iq = name; ui.icat = 'Alle'; ui.ifilter = 'all'; render(); toast(`„${name}“ angelegt – jetzt bewerten.`);
  }
  if (f.id === 'weigh') { e.preventDefault(); const d = new FormData(f), kg = Number(String(d.get('kg')).replace(',', '.')); if (!(kg >= 35 && kg <= 250)) return toast('Bitte ein Gewicht zwischen 35 und 250 kg eintragen.'); state.weights[d.get('date')] = Math.round(kg * 10) / 10; persist(); render(); toast('Messung gespeichert.'); }
  if (f.id === 'profile') {
    e.preventDefault(); const p = Object.fromEntries(new FormData(f)); const w = Number(p.w), h = Number(p.h), age = Number(p.age);
    state.profile = { h, w, age, sex: p.sex, pal: p.pal };
    const kcal = Math.round((10 * w + 6.25 * h - 5 * age + Number(p.sex)) * Number(p.pal)) + (p.phase === 'winter' ? 150 : 0), protein = Math.round(w * 1.6), fat = Math.round(kcal * .3 / 9);
    Object.assign(state.settings, { phase: p.phase, kcal, p: protein, f: fat, c: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4)) });
    persist(); render(); toast('Profil und Tagesziele gespeichert.');
  }
});
$('#editorDialog').addEventListener('close', () => { draft = null; });
document.addEventListener('keydown', e => {
  if (ui.tab !== 'ingredients' || (e.target instanceof Element && e.target.closest('input,select,textarea,dialog')) || !$('#swipe[data-id]')) return;
  const map = { ArrowRight: 'like', ArrowLeft: 'dislike', ArrowDown: 'neutral' };
  if (map[e.key]) { e.preventDefault(); rate($('#swipe').dataset.id, map[e.key]); }
});
// Untere Navigation ausblenden, solange die Bildschirmtastatur offen ist.
const typing = el => el && el.matches && el.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=button]),textarea');
document.addEventListener('focusin', e => { if (typing(e.target)) document.body.classList.add('typing'); });
document.addEventListener('focusout', () => setTimeout(() => { if (!typing(document.activeElement)) document.body.classList.remove('typing'); }, 60));

function afterRender() { if (ui.tab === 'ingredients') bindSwipe(); if (ui.tab === 'discover') bindDiscoverSwipe(); }

// Beim Zurückkehren zur App (z. B. am nächsten Tag) Datum aktualisieren.
let lastDay = today();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && today() !== lastDay) { lastDay = today(); ui.week = FF.startMonday(lastDay); ui.day = lastDay; render(); } });

/* =====================================================================
   Rezepte entdecken – bewährte Rezepte aus Rezeptpaketen → Swipe → Bibliothek/Plan
   ===================================================================== */
const DSTAT = { new: 'Neu', maybe: 'Vielleicht', liked: 'Gespeichert', nope: 'Nicht für mich' };
let dUndo = [], ddraft = null, ddKey = null;
function mins(r) { return r && r.minutes > 0 ? r.minutes + ' Min.' : 'Zeit offen'; }
function disc() { if (!state.discover || !Array.isArray(state.discover.items)) state.discover = { items: [], packs: [] }; if (!Array.isArray(state.discover.packs)) state.discover.packs = []; return state.discover; }
function dFind(key) { return disc().items.find(i => i.key === key); }
function dCuisines() { return [...new Set(disc().items.map(i => i.cuisine).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de')); }
function dQueue() { return disc().items.filter(i => i.status === 'new' && (ui.dcuisine === 'Alle' || i.cuisine === ui.dcuisine)).map(i => ({ i, a: FD.assess(state, catalog, i) })).sort((x, y) => y.a.score - x.a.score || String(x.i.addedAt).localeCompare(String(y.i.addedAt))); }
function srcLink(src, label) { return src ? `<a href="${esc(src.url)}" target="_blank" rel="noopener noreferrer">${esc(label || src.site)} ↗</a>` : ''; }
function recipeSourceBlock(r) {
  let h = '';
  if (r.source) h += `<p class="small">Quelle: ${srcLink(r.source, r.source.site + (r.source.title ? ' – ' + r.source.title : ''))}${r.source.rating != null && r.source.votes != null ? ` · ${String(r.source.rating).replace('.', ',')} ★ (${nf(r.source.votes)} Bewertungen)` : ''}</p>`;
  if (r.draft) h += `<div class="notice small"><b>Entwurf – noch nicht planbar.</b>${(r.pending || []).length ? '<br>Offen: ' + r.pending.map(esc).join(' · ') : ''}<br>Unter „Bearbeiten“ klären.</div>`;
  return h;
}
/** Mitgelieferte Rezeptpakete einmalig übernehmen (neue Zutaten starten als „Unbekannt“). */
function loadBundledPacks() {
  const packs = (window.FF_PACKS || []).filter(p => p && !disc().packs.includes(p.id));
  if (!packs.length) return;
  const msgs = [];
  for (const p of packs) { try { const r = FD.loadPack(state, p); msgs.push(`${r.newCards} neue Rezepte${r.newIngs ? `, ${r.newIngs} neue Zutaten zum Bewerten` : ''}`); } catch (e) { /* ungültiges Paket überspringen */ } }
  refresh(); persist();
  if (msgs.length) setTimeout(() => toast('Rezeptauswahl geladen: ' + msgs.join(' · ') + '. Zu finden unter „Entdecken“.'), 300);
}

/* --- Ansicht --- */
function discoverView() {
  const items = disc().items, count = s => items.filter(i => i.status === s).length;
  const decided = items.length - count('new');
  const cuisines = dCuisines();
  if (!['Alle', ...cuisines].includes(ui.dcuisine)) ui.dcuisine = 'Alle';
  return `<div class="page-head"><div><h1>Rezepte entdecken</h1><p class="muted">Bewährte Rezepte von Rezeptseiten, ausgewählt nach deinen Zutaten. Bewerte sie wie Karten – gemochte landen in deiner Bibliothek.</p></div></div>
  ${seg(Object.entries(DSTAT).map(([k, t]) => [k, `${t} (${count(k)})`]), ui.dview, 'd-view')}
  ${ui.dview === 'new' && cuisines.length > 1 ? `<div class="chips-row wrap">${['Alle', ...cuisines].map(c => `<button type="button" class="chipbtn" data-action="d-cuisine" data-v="${esc(c)}" aria-pressed="${c === ui.dcuisine}">${esc(c)}${c === 'Alle' ? '' : ` (${items.filter(i => i.status === 'new' && i.cuisine === c).length})`}</button>`).join('')}</div>` : ''}
  ${items.length ? `<div class="disc-progress"><span>${decided} von ${items.length} bewertet</span><progress max="${items.length}" value="${decided}"></progress></div>` : ''}
  ${ui.dview === 'new' ? discoverCard() : discoverList(ui.dview)}
  <details class="panel pack-import"><summary>Weitere Rezeptauswahl importieren</summary><p class="muted small">Neue Rezeptpakete (JSON) kommen als Datei, z. B. aus einer weiteren Recherche-Runde. Bereits vorhandene Rezepte werden übersprungen, neue Zutaten starten als „Unbekannt“.</p>
    <label class="btn file-btn">Rezeptpaket wählen<input type="file" accept="application/json,.json" data-change="pack-file" class="visually-hidden"></label></details>`;
}
function ingChip(l) {
  if (!l.id) return `<span class="ichip st-unmapped" title="Keiner Zutat zugeordnet">${esc(l.raw)} · ?</span>`;
  const i = imap.get(l.id), st = i ? i.status : 'unknown';
  const amt = l.unit === 'n. B.' ? ' · n. B.' : l.amount > 0 ? ' · ' + nf(l.amount) + ' ' + esc(l.unit) : ' · Menge ?';
  return `<span class="ichip st-${st}${l.unit === 'n. B.' ? ' minor' : ''}" title="${esc(FF.STATUS[st] + (l.notes && l.notes.length ? ' · ' + l.notes.join('; ') : ''))}">${esc(i ? i.name : l.id)}${amt}</span>`;
}
function clarifyBlock(i) {
  const ids = [...new Set((i.draft.lines || []).filter(l => l.id && (imap.get(l.id) || {}).status === 'unknown').map(l => l.id))];
  if (!ids.length) return '';
  return `<div class="clarify"><h3>Zutaten klären (${ids.length})</h3><p class="muted small">Deine Antwort gilt für alle Rezepte. Ein „Mag ich“ für das Rezept ändert keine Zutatenbewertung.</p>${ids.map(id => { const g = imap.get(id); return `<div class="clarify-row"><span>${esc(g.emoji || '')} ${esc(g.name)}</span><span class="btns"><button type="button" class="small" data-action="d-rate" data-id="${esc(id)}" data-v="like">Mag ich</button><button type="button" class="small" data-action="d-rate" data-id="${esc(id)}" data-v="neutral">Neutral</button><button type="button" class="small" data-action="d-rate" data-id="${esc(id)}" data-v="dislike">Nein</button></span></div>`; }).join('')}</div>`;
}
function discoverCard() {
  const q = dQueue();
  if (!q.length) return `<div class="panel empty-state"><p><b>${disc().items.some(i => i.status === 'new') ? 'In dieser Küche ist nichts mehr offen.' : disc().items.length ? 'Alle Karten bewertet.' : 'Noch keine Rezepte.'}</b></p><p>${disc().items.length ? 'Deine Favoriten findest du unter „Gespeichert“, Ideen zum Ausprobieren unter „Vielleicht“. Eine weitere Auswahl lässt sich unten importieren.' : 'Importiere unten ein Rezeptpaket.'}</p>${dUndo.length ? '<button type="button" data-action="d-undo">↶ Letzte Entscheidung rückgängig</button>' : ''}</div>`;
  const { i, a } = q[0], d = i.draft, iss = FD.issues(state, i).filter(x => !['unknown'].includes(x.key));
  const blocked = iss.some(x => x.key === 'dislike');
  const main = d.lines.filter(l => l.unit !== 'n. B.'), spices = d.lines.filter(l => l.unit === 'n. B.');
  return `<article class="dcard" data-key="${esc(i.key)}"><div class="dinfo" id="dswipe">
    <div class="row"><span class="chips-row">${i.cuisine ? `<span class="chip chip-train">${esc(i.cuisine)}</span>` : ''}${i.source ? `<span class="chip">${esc(i.source.site)}</span>` : ''}</span>${srcLink(i.source, 'Original öffnen')}</div>
    <h2><span aria-hidden="true">${esc(i.emoji || '🍲')}</span> ${esc(d.name || 'ohne Namen')}</h2>
    <p class="muted small">${d.minutes > 0 ? 'ca. ' + d.minutes + ' Min. aktiv' : 'Kochzeit offen'} · ${d.servings > 0 ? d.servings + ' Portionen' : 'Portionen offen'} · ${FF.GROUPS[d.type] || 'Warme Mahlzeit'}${d.devices.length ? ' · ' + d.devices.join(', ') : ''}</p>
    <div class="ichips">${main.map(ingChip).join('')}${spices.map(ingChip).join('')}</div>
    ${clarifyBlock(i)}
    ${a.reasons.length ? `<h3>Warum es passen könnte</h3><ul class="reasons">${a.reasons.map(x => `<li>✓ ${esc(x)}</li>`).join('')}</ul>` : ''}
    ${a.warnings.length ? `<ul class="reasons warnlist">${a.warnings.map(x => `<li>⚠ ${esc(x)}</li>`).join('')}</ul>` : ''}
    ${(i.adaptations || []).length ? `<div class="adapt"><b>Angepasst gegenüber dem Original:</b><ul>${i.adaptations.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
    <details class="steps-box"><summary>Zubereitung ansehen (${d.steps.length ? d.steps.length + ' Schritte' : 'fehlt'})</summary>${d.steps.length ? `<ol>${d.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : '<p class="warn small">Keine Schritte vorhanden.</p>'}${(i.notes || []).length ? `<ul class="muted small">${i.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}<p class="muted small">Zubereitung in eigenen Worten zusammengefasst – Details im ${srcLink(i.source, 'Original')}.</p></details>
    ${iss.length ? `<details class="issues"><summary>Offene Punkte (${iss.length})</summary><ul>${iss.map(x => `<li class="${x.blocking ? '' : 'muted'}">${esc(x.text)}</li>`).join('')}</ul></details>` : ''}
    <div class="dactions"><button type="button" data-action="d-decide" data-v="nope" title="Pfeil links">✕ Nicht für mich</button><button type="button" data-action="d-decide" data-v="maybe" title="Pfeil runter">? Vielleicht</button><button type="button" class="primary" data-action="d-decide" data-v="liked" title="Pfeil rechts">♡ Mag ich</button></div>
    ${blocked ? '<p class="warn small">Enthält eine abgelehnte Zutat. „Mag ich“ öffnet den Entwurf, damit du sie ersetzen oder entfernen kannst.</p>' : ''}
    <div class="row"><button type="button" class="small" data-action="d-edit" data-key="${esc(i.key)}">Prüfen &amp; bearbeiten</button><button type="button" class="small" data-action="d-undo" ${dUndo.length ? '' : 'disabled'}>↶ Rückgängig</button></div>
    <p class="muted small">Tastatur: → Mag ich · ← Nicht für mich · ↓ Vielleicht · E bearbeiten · Z rückgängig. Ziehen mit der Maus geht auch.</p>
    ${q.length > 1 ? `<p class="muted small">Als Nächstes: ${q.slice(1, 4).map(x => esc(x.i.draft.name || 'ohne Namen')).join(' · ')}</p>` : ''}
  </div></article>`;
}
function discoverList(status) {
  const list = disc().items.filter(i => i.status === status).sort((a, b) => String(b.decidedAt || b.addedAt).localeCompare(String(a.decidedAt || a.addedAt)));
  const empty = { maybe: 'Hier sammeln sich Ideen, die du mit „Vielleicht“ markierst. Sie werden nicht automatisch eingeplant.', liked: 'Mit „Mag ich“ gespeicherte Rezepte erscheinen hier und in deiner Rezeptbibliothek.', nope: 'Abgelehnte Rezepte. Sie werden nicht erneut vorgeschlagen.' }[status];
  if (!list.length) return `<div class="panel empty-state"><p>${empty}</p></div>`;
  return '<div class="dlist">' + list.map(i => {
    const r = i.recipeId ? byId.get(i.recipeId) : null, iss = FD.issues(state, i);
    let badges = '', acts = '';
    if (status === 'liked') {
      const pc = r && planCheck(r);
      badges = r ? (r.draft ? '<span class="chip warn">Entwurf</span>' : pc.ok === true ? '<span class="chip chip-train">planbar</span>' : pc.ok === 'trial' ? '<span class="chip">als Probiergericht planbar</span>' : `<span class="chip" title="${esc(pc.why || '')}">noch nicht planbar</span>`) : '<span class="chip warn">Rezept gelöscht</span>';
      acts = `${r ? `<button type="button" class="small" data-action="recipe" data-id="${esc(r.id)}">Rezept</button>` : ''}<button type="button" class="small" data-action="d-edit" data-key="${esc(i.key)}">Prüfen &amp; bearbeiten</button>${r ? `<button type="button" class="small primary" data-action="plan-recipe" data-id="${esc(r.id)}">Einplanen</button>` : ''}`;
    } else if (status === 'maybe') {
      acts = `<button type="button" class="small" data-action="d-edit" data-key="${esc(i.key)}">Prüfen &amp; bearbeiten</button><button type="button" class="small primary" data-action="d-decide" data-key="${esc(i.key)}" data-v="liked">♡ Mag ich</button><button type="button" class="small" data-action="d-decide" data-key="${esc(i.key)}" data-v="nope">✕ Nicht für mich</button>`;
    } else acts = `<button type="button" class="small" data-action="d-decide" data-key="${esc(i.key)}" data-v="new">Doch noch einmal ansehen</button>`;
    const open = iss.filter(x => x.blocking && x.key !== 'review');
    return `<article class="panel drow"><div><strong>${esc(i.emoji || '')} ${esc(i.draft.name || 'ohne Namen')}</strong> ${badges}<small class="muted">${esc(i.cuisine || '')}${i.source ? ' · ' + srcLink(i.source) : ''} · ${open.length ? open.map(x => esc(x.text)).join(' · ') : 'keine offenen Pflichtangaben'}</small></div><div class="row">${acts}</div></article>`;
  }).join('') + '</div>';
}

/* --- Entscheiden & Rückgängig --- */
function dropRecipe(id) {
  state.own = state.own.filter(o => o.id !== id); state.favorites = state.favorites.filter(x => x !== id); if (state.fixed === id) state.fixed = null;
  for (const d of Object.values(state.days)) for (const m of Object.values(d.meals)) if (m.id === id) { m.id = null; delete m.trial; }
}
function saveRecipeFor(item) {
  const existing = item.recipeId ? state.own.find(o => o.id === item.recipeId) : null;
  const r = FF.sanitizeRecipe(FD.toRecipe(state, item, existing), new Set(state.ingredients.map(i => i.id)));
  if (!r) throw new Error('Rezept konnte nicht gespeichert werden.');
  if (existing) state.own[state.own.indexOf(existing)] = r; else state.own.push(r);
  item.recipeId = r.id; return r;
}
function decide(key, status) {
  const i = dFind(key); if (!i || i.status === status) return;
  if (status === 'liked' && FD.issues(state, i).some(x => x.key === 'dislike')) { toast('Enthält eine abgelehnte Zutat – bitte im Entwurf ersetzen oder entfernen.'); openDiscEditor(key); return; }
  const before = JSON.stringify({ own: state.own, days: state.days, item: i });
  const entry = { key, prev: i.status, prevRecipe: i.recipeId, created: false };
  try {
    if (status === 'liked') { const had = !!i.recipeId && state.own.some(o => o.id === i.recipeId); const r = saveRecipeFor(i); entry.created = !had; entry.recipeId = r.id; }
    i.status = status; i.decidedAt = new Date().toISOString();
    refresh(); FF.clean(state, catalog, today());
    if (!save()) throw new Error('Speicher voll – Entscheidung nicht gespeichert.');
  } catch (e) { const b = JSON.parse(before); state.own = b.own; state.days = b.days; Object.assign(i, b.item); refresh(); return toast(e.message); }
  dUndo.push(entry); if (dUndo.length > 30) dUndo.shift();
  const r = i.recipeId && byId.get(i.recipeId), pc = r && planCheck(r);
  toast(status === 'liked' ? (r && r.draft ? `„${r.name}“ als Entwurf gespeichert – offene Punkte unter „Gespeichert“ klären.` : pc && pc.ok === true ? `„${r.name}“ gespeichert und planbar.` : `„${i.draft.name}“ gespeichert. ${pc && pc.why ? pc.why : ''}`) : status === 'maybe' ? 'Zu „Vielleicht“ gelegt.' : status === 'nope' ? 'Wird nicht mehr vorgeschlagen.' : 'Wieder bei „Neu“.');
  render();
}
function undoDecision() {
  const e = dUndo.pop(); if (!e) return toast('Nichts zum Rückgängigmachen.');
  const i = dFind(e.key); if (!i) return;
  if (e.created && e.recipeId) { dropRecipe(e.recipeId); i.recipeId = e.prevRecipe || null; }
  i.status = e.prev; i.decidedAt = ''; persist(); if (e.prev === 'new') ui.dview = 'new'; render(); toast('Rückgängig gemacht.');
}

/* --- Swipe mit der Maus --- */
function bindDiscoverSwipe() {
  const card = $('#dswipe'); if (!card) return;
  let start = null;
  card.onpointerdown = e => { if (e.button !== 0 || e.target.closest('button,a,input,select,textarea,summary,details')) return; start = { x: e.clientX, y: e.clientY }; card.setPointerCapture(e.pointerId); };
  card.onpointermove = e => { if (!start) return; const dx = e.clientX - start.x; card.style.transform = `translateX(${Math.max(-140, Math.min(140, dx))}px) rotate(${dx / 40}deg)`; card.dataset.hint = dx > 50 ? 'like' : dx < -50 ? 'dislike' : ''; };
  card.onpointerup = e => { if (!start) return; const dx = e.clientX - start.x, dy = e.clientY - start.y; start = null; card.style.transform = ''; card.dataset.hint = ''; const key = card.closest('.dcard').dataset.key; if (Math.abs(dx) > 100 && Math.abs(dx) > Math.abs(dy)) decide(key, dx > 0 ? 'liked' : 'nope'); else if (dy > 120 && Math.abs(dy) > Math.abs(dx)) decide(key, 'maybe'); };
  card.onpointercancel = () => { start = null; card.style.transform = ''; card.dataset.hint = ''; };
}

/* --- Entwurf prüfen & bearbeiten --- */
function openDiscEditor(key) {
  const i = dFind(key); if (!i) return;
  ddKey = key; ddraft = JSON.parse(JSON.stringify(i.draft));
  renderDiscEditor();
}
function renderDiscEditor() {
  const i = dFind(ddKey); if (!i || !ddraft) return;
  const dlg = $('#editorDialog'), iss = FD.issues(state, i);
  dlg.innerHTML = `<form id="disc-form"><div class="dlg-head"><h2 id="editor-title">Rezept prüfen</h2><button type="button" class="icon-btn" data-action="close-editor" aria-label="Schließen">✕</button></div>
    ${i.source ? `<p class="small">Quelle: ${srcLink(i.source, i.source.site + (i.source.title ? ' – ' + i.source.title : ''))}</p>` : ''}
    ${iss.length ? `<div class="notice small"><b>Offen:</b> ${iss.map(x => esc(x.text)).join('<br>')}</div>` : ''}
    <div class="fgrid"><label class="field span2">Name<input name="name" maxlength="80" value="${esc(ddraft.name)}"></label>
      <label class="field">Mahlzeit<select name="type">${Object.entries(FF.GROUPS).map(([v, t]) => `<option value="${v}" ${ddraft.type === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="field">Portionen laut Rezept<input name="servings" type="number" min="1" max="100" step="1" value="${ddraft.servings || ''}" placeholder="offen"></label>
      <label class="field">Aktive Zeit (Min.)<input name="minutes" type="number" min="1" max="600" value="${ddraft.minutes || ''}" placeholder="offen"></label></div>
    <fieldset><legend>Geräte</legend><div class="chips-row wrap">${FD.AVAILABLE.map(g => `<label class="switch-inline"><input type="checkbox" name="dev" value="${g}" ${ddraft.devices.includes(g) ? 'checked' : ''}> ${g}</label>`).join('')}</div>
      ${(ddraft.missingDevices || []).length ? `<p class="warn small">Laut Rezept nötig, aber nicht vorhanden: ${ddraft.missingDevices.map(esc).join(', ')}.</p>` : ''}</fieldset>
    <fieldset><legend>Zutaten (Mengen für alle Portionen laut Rezept)</legend><div id="dd-lines"></div><button type="button" class="small" data-action="dd-add">+ Zeile</button></fieldset>
    <label class="field">Zubereitung (ein Schritt pro Zeile)<textarea name="steps" rows="6">${esc(ddraft.steps.join('\n'))}</textarea></label>
    <div class="fgrid"><label class="field span2">Tags, mit Komma<input name="tags" value="${esc(ddraft.tags.join(', '))}"></label></div>
    <fieldset><legend>Nährwerte pro Portion (optional, nur wenn bekannt)</legend><div class="fgrid four">${['Energie (kcal)', 'Protein (g)', 'Kohlenhydrate (g)', 'Fett (g)'].map((l, j) => `<label class="field">${l}<input type="number" min="0" step="any" name="nut${j}" value="${ddraft.manual && ddraft.manual[j] != null ? ddraft.manual[j] : ''}" placeholder="offen"></label>`).join('')}</div>
      <small class="muted">Ohne Eintrag berechnet FoodFlow Werte nur aus Gramm-Angaben bekannter Zutaten; sonst bleiben sie offen.</small></fieldset>
    <div class="dlg-actions"><button type="button" data-action="close-editor">Abbrechen</button><button type="submit" class="primary">Speichern</button></div></form>`;
  ddLines();
  if (!dlg.open) dlg.showModal();
}
function ddLines() {
  const opts = [...state.ingredients].sort((a, b) => a.name.localeCompare(b.name, 'de'));
  $('#dd-lines').innerHTML = ddraft.lines.length ? ddraft.lines.map((l, ix) => {
    const ing = l.id && imap.get(l.id), st = ing ? ing.status : null;
    return `<div class="dd-line"><small class="dd-raw">${esc(l.raw || 'neue Zeile')}</small>
      <input type="number" min="0" step="any" value="${l.amount == null ? '' : l.amount}" data-dd-amount="${ix}" aria-label="Menge" placeholder="Menge">
      <select data-dd-unit="${ix}" aria-label="Einheit"><option value="">Einheit</option>${FF.UNITS.map(u => `<option ${u === l.unit ? 'selected' : ''}>${u}</option>`).join('')}</select>
      <select data-dd-ing="${ix}" aria-label="Zutat"><option value="">– nicht zugeordnet –</option>${opts.map(o => `<option value="${esc(o.id)}" ${o.id === l.id ? 'selected' : ''}>${esc(o.name)}${o.status !== 'like' ? ' (' + FF.STATUS[o.status] + ')' : ''}</option>`).join('')}</select>
      <span class="ichip st-${st || 'unmapped'}">${st ? esc(FF.STATUS[st]) : 'offen'}</span>
      <span class="dd-btns"><button type="button" class="small" data-action="dd-newing" data-ix="${ix}" title="Als neue Zutat anlegen">Neu</button><button type="button" class="icon-btn small" data-action="dd-remove" data-ix="${ix}" aria-label="Zeile entfernen">✕</button></span></div>`;
  }).join('') : '<p class="muted small">Keine Zutaten. Zeilen hinzufügen.</p>';
}
function ddSync() {
  const f = $('#disc-form'); if (!f || !ddraft) return;
  ddraft.lines.forEach((l, ix) => {
    const a = f.querySelector(`[data-dd-amount="${ix}"]`), u = f.querySelector(`[data-dd-unit="${ix}"]`), g = f.querySelector(`[data-dd-ing="${ix}"]`);
    if (a) { const v = Number(String(a.value).replace(',', '.')); l.amount = a.value !== '' && v > 0 ? v : null; }
    if (u) l.unit = u.value;
    if (g) l.id = g.value || null;
    if (l.unit === 'n. B.' && l.amount == null) l.amount = 1;
  });
  ddraft.name = f.name.value.trim(); ddraft.type = f.type.value;
  ddraft.servings = Number(f.servings.value) > 0 ? Number(f.servings.value) : null; ddraft.minutes = Number(f.minutes.value) > 0 ? Number(f.minutes.value) : null;
  ddraft.devices = [...f.querySelectorAll('[name=dev]:checked')].map(x => x.value);
  ddraft.steps = f.steps.value.split('\n').map(x => x.replace(/^\s*\d{1,2}[.)]\s*/, '').trim()).filter(Boolean).slice(0, 40);
  ddraft.tags = FF.tagsFrom(f.tags.value);
  ddraft.manual = [0, 1, 2, 3].map(j => f['nut' + j].value === '' ? null : Number(f['nut' + j].value));
}
function saveDiscEditor() {
  ddSync(); const i = dFind(ddKey); if (!i) return;
  const before = JSON.stringify({ own: state.own, item: i });
  for (const l of ddraft.lines) if (l.amount != null && !l.unit) l.unit = 'Stück';
  i.draft = ddraft; i.reviewed = true;
  try { if (i.status === 'liked') saveRecipeFor(i); refresh(); FF.clean(state, catalog, today()); if (!save()) throw new Error('Speicher voll – nicht gespeichert.'); }
  catch (e) { const b = JSON.parse(before); state.own = b.own; Object.assign(i, b.item); refresh(); return toast(e.message); }
  $('#editorDialog').close(); render();
  const open = FD.issues(state, i).filter(x => x.blocking);
  toast(open.length ? `Gespeichert. Noch offen: ${open.length} Punkt(e).` : 'Gespeichert – alle Pflichtangaben vorhanden.');
}

/* --- Einplanen --- */
function planCheck(r) {
  if (!r) return { ok: false, why: 'Rezept nicht gefunden.' };
  if (r.draft) return { ok: false, why: 'Entwurf: ' + ((r.pending || []).length ? 'offene Zutaten/Mengen' : 'Angaben noch nicht vollständig') + '.' };
  const st = r.items.map(x => imap.get(x.id)).filter(Boolean);
  const dis = st.filter(i => i.status === 'dislike'), unk = st.filter(i => i.status === 'unknown'), neu = st.filter(i => i.status === 'neutral');
  if (dis.length) return { ok: false, why: 'Enthält abgelehnte Zutaten: ' + dis.map(i => i.name).join(', ') };
  if (unk.length) return { ok: false, why: 'Erst diese Zutaten bewerten: ' + unk.map(i => i.name).join(', ') };
  if (r.minutes > state.settings.maxTime) return { ok: false, why: `Kochzeit ${r.minutes} Min. liegt über deinem Limit (${state.settings.maxTime} Min., änderbar unter Rezepte).` };
  if (FF.safe(state, r, false, imap)) return { ok: true };
  if (neu.length && FF.safe(state, r, true, imap)) return { ok: 'trial', why: 'Neutrale Zutaten: ' + neu.map(i => i.name).join(', ') };
  return { ok: false, why: 'Passt nicht zu deiner Ernährungsform.' };
}
function openPlan(id) {
  const r = byId.get(id), dlg = $('#planDialog'), c = planCheck(r);
  const meals = Object.entries(FF.MEALS).filter(([k]) => r && FF.fits(r, k));
  const def = today() < ui.week ? ui.week : today();
  dlg.innerHTML = `<form id="plan-form"><div class="dlg-head"><h2 id="plan-title">Einplanen</h2><button type="button" class="icon-btn" data-action="close-plan" aria-label="Schließen">✕</button></div>
    <p><strong>${esc(r ? r.name : '')}</strong></p>
    ${c.ok === false ? `<p class="notice warn small">${esc(c.why)}</p><div class="dlg-actions"><button type="button" data-action="close-plan">Schließen</button></div>` : `
    <input type="hidden" name="rid" value="${esc(id)}">
    <div class="fgrid"><label class="field">Datum<input type="date" name="date" required value="${def}"></label>
    <label class="field">Mahlzeit<select name="k">${meals.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label></div>
    ${c.ok === 'trial' ? `<label class="switch-inline"><input type="checkbox" name="trial" required> Bewusst als Probiergericht einplanen (${esc(c.why)})</label>` : ''}
    <div class="dlg-actions"><button type="button" data-action="close-plan">Abbrechen</button><button class="primary">Einplanen</button></div>`}</form>`;
  if (!dlg.open) dlg.showModal();
}
function submitPlan(f) {
  const id = f.rid.value, date = f.date.value, k = f.k.value, r = byId.get(id), c = planCheck(r);
  if (!date || !r || c.ok === false) return toast('Nicht einplanbar.');
  const d = FF.ensureDay(state, date);
  if (d.excluded && !confirm('Dieser Tag ist ausgelassen. Wieder einschalten und einplanen?')) return;
  if (k === 'a' && d.prep && !confirm('Für diesen Tag ist „Mittags fürs Abendessen vorkochen“ an. Ausschalten und dieses Rezept abends einplanen?')) return;
  const m = d.meals[k], old = m.id && byId.get(m.id);
  if (old && old.id !== id && !confirm(`${FF.MEALS[k]} am ${dLong(date)} ist schon „${old.name}“. Ersetzen?`)) return;
  delete d.excluded; if (k === 'a') delete d.prep;
  m.active = true; m.id = id; if (c.ok === 'trial') m.trial = true; else delete m.trial;
  persist(); $('#planDialog').close(); if ($('#recipeDialog').open) $('#recipeDialog').close();
  ui.day = date; ui.week = FF.mondayOf(date); render();
  toast(`Eingeplant: ${WD_LONG[FF.weekday(date)]}, ${dLong(date)} · ${FF.MEALS[k]}${m.trial ? ' (Probiergericht)' : ''}`);
}

Object.assign(actions, {
  'd-view': el => { ui.dview = el.dataset.v; render(); },
  'd-cuisine': el => { ui.dcuisine = el.dataset.v; render(); },
  'd-decide': el => { const key = el.dataset.key || (el.closest('.dcard') || {}).dataset?.key; if (key) decide(key, el.dataset.v); },
  'd-undo': () => undoDecision(),
  'd-edit': el => openDiscEditor(el.dataset.key),
  'd-rate': el => rate(el.dataset.id, el.dataset.v),
  'dd-add': () => { ddSync(); ddraft.lines.push({ raw: '', amount: null, unit: '', id: null, auto: false, notes: [] }); ddLines(); },
  'dd-remove': el => { ddSync(); ddraft.lines.splice(Number(el.dataset.ix), 1); ddLines(); },
  'dd-newing': el => {
    ddSync(); const l = ddraft.lines[Number(el.dataset.ix)];
    const name = (prompt('Name der neuen Zutat (wird als „Unbekannt“ angelegt und muss von dir bewertet werden):', '') || '').trim();
    if (!name) return;
    let ing = state.ingredients.find(i => i.name.toLocaleLowerCase('de') === name.toLocaleLowerCase('de'));
    if (!ing) { ing = { id: 'custom-' + Date.now().toString(36), name: name.slice(0, 60), category: 'Sonstiges', emoji: '✳', nutrition: [0, 0, 0, 0], status: 'unknown' }; state.ingredients.push(ing); persist(); refresh(); }
    l.id = ing.id; ddLines();
  },
  'plan-recipe': el => openPlan(el.dataset.id),
  'close-plan': () => $('#planDialog').close()
});
changes['pack-file'] = async el => {
  const file = el.files[0]; el.value = ''; if (!file) return;
  try {
    if (file.size > 5 * 1024 * 1024) throw new Error('Datei zu groß.');
    let raw; try { raw = JSON.parse(await file.text()); } catch (e) { throw new Error('Die Datei ist keine gültige JSON-Datei.'); }
    const prev = JSON.stringify(state); const res = FD.loadPack(state, raw);
    if (!save()) { state = JSON.parse(prev); throw new Error('Speicher voll – Paket nicht übernommen.'); }
    ui.dview = 'new'; render(); toast(`„${res.title}“: ${res.newCards} neue Rezepte, ${res.newIngs} neue Zutaten zum Bewerten${res.skipped ? `, ${res.skipped} schon vorhanden` : ''}.`);
  } catch (e) { toast(e.message || 'Rezeptpaket konnte nicht gelesen werden.'); }
};
document.addEventListener('submit', e => {
  const fid = e.target.getAttribute('id');
  if (fid === 'disc-form') { e.preventDefault(); saveDiscEditor(); }
  if (fid === 'plan-form') { e.preventDefault(); submitPlan(e.target); }
});
$('#editorDialog').addEventListener('close', () => { ddraft = null; ddKey = null; });
document.addEventListener('keydown', e => {
  const t = e.target instanceof Element ? e.target : null;
  if (ui.tab !== 'discover' || ui.dview !== 'new' || e.ctrlKey || e.metaKey || e.altKey || (t && t.closest('input,select,textarea,[contenteditable],summary')) || $$('dialog').some(d => d.open)) return;
  const card = $('.dcard'), key = card && card.dataset.key;
  const map = { ArrowRight: 'liked', ArrowLeft: 'nope', ArrowDown: 'maybe' };
  if (key && map[e.key]) { e.preventDefault(); decide(key, map[e.key]); }
  else if (key && (e.key === 'e' || e.key === 'E')) { e.preventDefault(); openDiscEditor(key); }
  else if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') { e.preventDefault(); undoDecision(); }
});
/* =====================================================================
   Barcode-Scanner – Kamera (nur im Speicher, keine Bilder gespeichert) → Barcode → Open Food Facts → Zutat „Mag ich“
   ===================================================================== */
const SCAN_LIB = { src: 'https://cdn.jsdelivr.net/npm/barcode-detector@3.2.3/dist/iife/ponyfill.js', integrity: 'sha384-ZQvvHKgw7Ktqkui5vapXokyfDpQcnXLZhR9hfFMh8rUQztTRNywKQdQ994308nhY' };
const SCAN_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
// ZXing liest zusätzlich GS1 DataBar (kleiner rechteckiger Code auf Frischfleisch/Obst) und GS1-128
const ZX_FORMATS = [...SCAN_FORMATS, 'databar', 'databar_omni', 'databar_stacked', 'databar_stacked_omni', 'databar_expanded', 'databar_expanded_stacked', 'databar_limited', 'code_128', 'itf_14'];
const RATE = { max: 12, windowMs: 60000 }; // Open Food Facts erlaubt 15 Produktabfragen pro Minute; wir bleiben darunter
const sc = { stream: null, track: null, caps: {}, torch: false, zoom: 1, timer: 0, detectors: [], engine: '', n: 0, busy: false, last: '', hits: 0, ctrl: null, code: '', kind: 'ean', kg: null, view: null, undo: null, camMsg: '', times: [], run: 0, retry: null, closed: false };

/* --- Darstellung in der Zutatenliste --- */
const fmtVal = (v, u = ' g') => v == null ? '?' : nf(v > 0 && v < 1 ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10) + u;
function productThumb(i) { return `<span class="pthumb" aria-hidden="true">${i.product.image ? `<img src="${esc(i.product.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<span>${esc(i.emoji || '🛒')}</span></span>`; }
function valuesLine(i) {
  const p = FS.info(i), n = i.nutrition || [], unit = p && p.ref ? p.ref.unit : 'g';
  if (!FF.hasNutrition(i)) return '<span class="warn">Nährwerte unbekannt</span>';
  return `je 100 ${esc(unit)}: ${fmtVal(n[0], ' kcal')} · P ${fmtVal(n[1])} · KH ${fmtVal(n[2])} · F ${fmtVal(n[3])}`;
}
function sourceLine(p) { return `${p.manual ? 'Eigene Eingabe' : `Quelle: <a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">Open Food Facts ↗</a> (ODbL)`}${p.fetched ? (p.manual ? ' · angelegt ' : ' · abgerufen ') + esc(dShort(p.fetched)) : ''}${p.edited ? ' · <b>von dir korrigiert</b>' : ''}`; }
/** Karte eines eigenständigen Produkts (noch nicht zusammengeführt). */
function productInfo(i) {
  const p = i.product, parent = i.parent && imap.get(i.parent);
  return `<p class="small muted">${[p.brand, p.quantity, 'EAN ' + p.barcode].filter(Boolean).map(esc).join(' · ')}</p>
    <p class="small">${valuesLine(i)}</p>
    <p class="small muted">${sourceLine(p)}</p>
    ${p.checks.length ? `<p class="small warn">⚠ Bitte prüfen: ${p.checks.map(esc).join(' ')}</p>` : ''}
    ${parent ? `<button type="button" class="small primary" data-action="merge-one" data-id="${esc(i.id)}">Mit „${esc(parent.name)}“ zusammenführen</button>` : ''}`;
}
/** Zutat mit übernommenen Scan-Makros. */
function scanInfo(i) {
  const p = i.scan;
  return `<p class="small">${valuesLine(i)}</p><p class="small muted">Makros aus Scan: ${esc([p.name, p.brand].filter(Boolean).join(' · '))}${i.barcodes && i.barcodes.length > 1 ? ` · ${i.barcodes.length} Barcodes` : ''}</p>
    <p class="small muted">${sourceLine(p)}</p>${p.checks.length ? `<p class="small warn">⚠ Bitte prüfen: ${p.checks.map(esc).join(' ')}</p>` : ''}
    <button type="button" class="small" data-action="scan-edit" data-id="${esc(i.id)}">Makros bearbeiten</button>`;
}
/** 9.5.1: Nährwerte normaler Zutaten sichtbar machen (vorher nur bei gescannten). */
function baseInfo(i) {
  const src = /^(extra|catalog)-/.test(i.id) ? 'Mittelwert aus Nährwerttabellen (USDA, Bundeslebensmittelschlüssel, Herstellerangaben)' : /^i\d+$/.test(i.id) ? 'Richtwert' : '';
  return `<p class="small">${valuesLine(i)}</p>${src && FF.hasNutrition(i) ? `<p class="small muted">${src}</p>` : ''}`;
}
function productsOf(i) { const list = state.ingredients.filter(p => p.parent === i.id); return list.length ? `<p class="small muted">Noch getrennt: ${list.slice(0, 3).map(p => esc(FS.label(p))).join(', ')}${list.length > 3 ? ' …' : ''}</p>` : ''; }
function genericList() { return state.ingredients.filter(x => !x.product).slice().sort((a, b) => a.name.localeCompare(b.name, 'de')); }
function parentOptions(sel) { return `<option value="">Keine – als neue Zutat anlegen</option>` + genericList().map(g => `<option value="${esc(g.id)}" ${g.id === sel ? 'selected' : ''}>${esc(g.name)}${g.status === 'dislike' ? ' (abgelehnt)' : ''}</option>`).join(''); }
/** Allgemeine Zutat und ihre noch getrennten Produkte (für die bewusste Auswahl im Rezepteditor). */
function family(id) { const i = imap.get(id); if (!i) return []; const base = i.parent || (i.product ? null : i.id); if (!base) return [i]; return [imap.get(base), ...state.ingredients.filter(p => p.parent === base)].filter(Boolean); }
/** Noch getrennte Produkte, die sich mit ihrer Zutat zusammenführen lassen. */
function mergeable() { return state.ingredients.filter(i => i.product && i.parent && imap.get(i.parent) && imap.get(i.parent).status !== 'dislike'); }
function mergeBanner() { const m = mergeable(); return m.length ? `<div class="notice small merge-banner"><b>${plural(m.length, 'gescanntes Produkt ist', 'gescannte Produkte sind')} doppelt</b> (Produkt und passende Zutat). Zusammenführen übernimmt die Makros des Produkts in die Zutat und entfernt den doppelten Eintrag. <button type="button" class="small primary" data-action="merge-all">Alle zusammenführen</button></div>` : ''; }

/* --- Schnappschuss für Rückgängig --- */
function snapshot() { return JSON.stringify({ ingredients: state.ingredients, own: state.own, edits: state.edits, history: state.history, discover: state.discover, dupeOk: state.dupeOk || [] }); }
function restore(snap) { const s = JSON.parse(snap); state.ingredients = s.ingredients; state.own = s.own; state.edits = s.edits; state.history = s.history; if (s.discover) state.discover = s.discover; state.dupeOk = s.dupeOk; }

/* --- Dialog --- */
function openScan(editId, targetId) {
  const dlg = $('#scanDialog'); sc.run++; sc.closed = false; sc.busy = false; sc.last = ''; sc.hits = 0; sc.view = null; sc.undo = null; sc.code = ''; sc.camMsg = ''; sc.retry = null; sc.read = null;
  sc.target = targetId || ''; sc.assignTo = targetId || '';
  const tgt = targetId ? state.ingredients.find(i => i.id === targetId) : null;
  dlg.innerHTML = `<div class="dlg-head"><h2 id="scan-title">${editId ? 'Makros bearbeiten' : tgt ? `Barcode für „${esc(tgt.name)}“` : 'Barcode scannen'}</h2><button type="button" class="icon-btn" data-action="scan-close" aria-label="Schließen">✕</button></div>
    <div id="scan-cam" class="scan-cam" ${editId ? 'hidden' : ''}><video id="scan-video" playsinline muted autoplay aria-label="Kamerabild"></video><span class="scan-frame" aria-hidden="true"></span></div>
    <p id="scan-status" class="small muted" aria-live="polite"></p>
    <div id="scan-cam-btns" class="row-btns" ${editId ? 'hidden' : ''}></div>
    <form id="scan-manual" class="filters" ${editId ? 'hidden' : ''}><input name="code" class="grow" inputmode="numeric" autocomplete="off" maxlength="16" placeholder="Barcode-Nummer eintippen" aria-label="Barcode-Nummer"><button>Suchen</button></form>
    <div id="scan-result" aria-live="polite"></div>
    <p class="small muted scan-legal">Produktdaten: <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer">Open Food Facts</a>, Lizenz ODbL, von Freiwilligen gepflegt – ohne Gewähr. Übertragen wird nur die Barcodenummer. Kamerabilder werden nur im Gerät ausgewertet und nie gespeichert.</p>`;
  if (!dlg.open) dlg.showModal();
  if (editId) { const i = state.ingredients.find(x => x.id === editId), p = FS.info(i); if (p) { sc.code = p.barcode; sc.view = { kind: 'existing', id: i.id, edit: true }; } renderResult(); }
  else startCamera();
}
function setStatus(t) { const el = $('#scan-status'); if (el) el.textContent = t; }
function camButtons(html) { const el = $('#scan-cam-btns'); if (el) el.innerHTML = html; }
const HINT = 'Barcode in den Rahmen halten. Bei Fleisch und Waagen-Etiketten den Strichcode oder den kleinen rechteckigen Code (GS1 DataBar) anvisieren; spiegelt die Folie, die Packung leicht kippen.';

/* --- Kamera --- */
function isIOS() { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
function permissionHelp() {
  return isIOS() ? 'iPhone/Safari: in der Adressleiste auf „aA“ → Website-Einstellungen → Kamera → Erlauben. Als App vom Home-Bildschirm: Einstellungen → Apps → Safari → Kamera → Fragen oder Erlauben, dann FoodFlow neu öffnen.'
    : 'Android/Chrome: auf das Symbol links neben der Adresse tippen → Berechtigungen → Kamera → Zulassen, dann „Kamera starten“.';
}
function loadZXing() {
  if (window.BarcodeDetectionAPI) return Promise.resolve();
  return new Promise((res, rej) => { // Erkennung per WebAssembly (ZXing), einmalig aus dem Netz geladen, per Prüfsumme gesichert
    const s = document.createElement('script'); s.src = SCAN_LIB.src; s.integrity = SCAN_LIB.integrity; s.crossOrigin = 'anonymous'; s.referrerPolicy = 'no-referrer';
    s.onload = res; s.onerror = () => { s.remove(); rej(new Error('lib')); }; document.head.append(s);
  });
}
/** Erkenner: eingebaut (Android, schnell bei EAN) und ZXing (alle Geräte, auch DataBar) – abwechselnd pro Bild. */
async function getDetectors() {
  if (sc.detectors.length) return sc.detectors;
  const list = [];
  if ('BarcodeDetector' in window) {
    try { const f = await window.BarcodeDetector.getSupportedFormats(); if (f.includes('ean_13')) list.push({ name: 'eingebaut', d: new window.BarcodeDetector({ formats: [...SCAN_FORMATS, 'code_128', 'itf'].filter(x => f.includes(x)) }) }); } catch (e) { /* weiter mit ZXing */ }
  }
  try {
    await loadZXing(); let d;
    try { d = new window.BarcodeDetectionAPI.BarcodeDetector({ formats: ZX_FORMATS }); } catch (e) { d = new window.BarcodeDetectionAPI.BarcodeDetector({ formats: SCAN_FORMATS }); }
    list.push({ name: 'ZXing', d });
  } catch (e) { if (!list.length) throw e; }
  sc.detectors = list; sc.engine = list.map(x => x.name).join(' + '); return list;
}
function camControls() {
  const c = sc.caps || {};
  return '<button type="button" data-action="scan-stop">Kamera aus</button>'
    + (c.torch ? `<button type="button" data-action="scan-torch" aria-pressed="${sc.torch}">💡 Licht</button>` : '')
    + (c.zoom && c.zoom.max >= 1.8 ? `<button type="button" data-action="scan-zoom" aria-pressed="${sc.zoom > 1}">🔍 Zoom ${sc.zoom > 1 ? '1×' : '2×'}</button>` : '');
}
async function startCamera() {
  const run = sc.run; stopCamera(); sc.busy = false; sc.last = ''; sc.hits = 0; sc.torch = false; sc.zoom = 1;
  camButtons('');
  if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    sc.camMsg = 'Die Kamera ist nur über HTTPS erlaubt (z. B. deine Cloudflare-Adresse) oder am PC unter http://localhost. Über eine WLAN-Adresse wie http://192.168… blockiert der Browser sie. Tippe die Nummer unten ein.';
    $('#scan-cam').hidden = true; setStatus(sc.camMsg); return;
  }
  setStatus('Kamera wird gestartet …');
  try {
    // Höhere Auflösung hilft bei kleinen, dünn gedruckten Waagen-Etiketten
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
    if (run !== sc.run || !$('#scanDialog').open) { stream.getTracks().forEach(t => t.stop()); return; }
    sc.stream = stream; sc.track = stream.getVideoTracks()[0] || null;
    sc.caps = sc.track && sc.track.getCapabilities ? sc.track.getCapabilities() : {};
    if (sc.caps.focusMode && sc.caps.focusMode.includes('continuous')) sc.track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
    const v = $('#scan-video'); $('#scan-cam').hidden = false; v.srcObject = stream;
    try { await v.play(); } catch (e) { /* iOS startet mit autoplay+muted */ }
  } catch (e) {
    const name = e && e.name;
    sc.camMsg = name === 'NotAllowedError' || name === 'SecurityError' ? 'Kamerazugriff wurde nicht erlaubt. ' + permissionHelp() + ' Du kannst die Nummer auch unten eintippen.'
      : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'Keine Kamera gefunden. Tippe die Barcode-Nummer unten ein.'
      : name === 'NotReadableError' ? 'Die Kamera wird gerade von einer anderen App benutzt. Schließe sie und tippe auf „Kamera starten“.'
      : 'Die Kamera konnte nicht gestartet werden. Tippe die Nummer unten ein.';
    $('#scan-cam').hidden = true; setStatus(sc.camMsg); camButtons('<button type="button" data-action="scan-camera">Kamera starten</button>'); return;
  }
  try { await getDetectors(); }
  catch (e) { stopCamera(); $('#scan-cam').hidden = true; setStatus('Das Scan-Modul konnte nicht geladen werden (beim ersten Scan auf diesem Gerät ist Internet nötig). Tippe die Nummer unten ein.'); camButtons('<button type="button" data-action="scan-camera">Erneut versuchen</button>'); return; }
  if (run !== sc.run || !sc.stream) return;
  setStatus(HINT + ' Erkennung: ' + sc.engine + '.');
  camButtons(camControls());
  tick(run);
}
async function tick(run) {
  if (!$('#scanDialog').open) { stopCamera(); return; } // Sicherheitsnetz: Dialog zu → Kamera aus
  if (run !== sc.run || !sc.stream || sc.busy) return;
  const v = $('#scan-video');
  if (v && v.readyState >= 2 && sc.detectors.length) {
    const det = sc.detectors[sc.n++ % sc.detectors.length].d;
    try {
      const found = await det.detect(v);
      for (const b of found || []) {
        const r = FS.readCode(b.rawValue); if (!r) continue; // Prüfziffer falsch → ignorieren
        if (r.code === sc.last) sc.hits++; else { sc.last = r.code; sc.hits = 1; }
        if (sc.hits >= 2 && !sc.busy) { onCode(r); return; } // zweimal gleich gelesen = sicher
      }
    } catch (e) { /* einzelnes Bild nicht auswertbar */ }
  }
  if (run === sc.run && sc.stream) sc.timer = setTimeout(() => tick(run), 90);
}
function stopCamera() {
  clearTimeout(sc.timer); sc.timer = 0;
  if (sc.stream) { sc.stream.getTracks().forEach(t => t.stop()); sc.stream = null; }
  sc.track = null;
  const v = $('#scan-video'); if (v) { try { v.pause(); } catch (e) { /* egal */ } v.srcObject = null; }
}
function onCode(r) {
  if (sc.busy) return; sc.busy = true; stopCamera(); // Kamera sofort aus: kein Mehrfacherkennen
  if (navigator.vibrate) try { navigator.vibrate(40); } catch (e) { /* egal */ }
  $('#scan-cam').hidden = true; camButtons('<button type="button" class="primary" data-action="scan-next">Nächstes Produkt scannen</button>');
  lookup(r.code, r);
}
function kindNote() {
  return sc.kind === 'instore' ? '<p class="small muted">Waagen-Etikett erkannt: Preis bzw. Gewicht im Code werden ignoriert, damit jede Packung dieses Artikels wiedererkannt wird.</p>'
    : sc.kind === 'gs1' ? `<p class="small muted">GS1-DataBar-Code erkannt${sc.kg ? ` (Packung ${nf(sc.kg)} kg)` : ''}.</p>` : '';
}

/* --- Produktsuche --- */
async function lookup(code, r) {
  sc.code = code; sc.retry = null; sc.kind = r ? r.kind : 'ean'; sc.kg = r ? r.kg : null; sc.read = r || sc.read || { code, full: code, raw: code, format: code.length === 8 ? 'EAN-8' : 'EAN-13' };
  const existing = FS.findByBarcode(state.ingredients, code);
  if (existing) { sc.view = { kind: 'existing', id: existing.id }; setStatus(''); renderResult(); return; } // offline verfügbar, keine Abfrage
  // Händler-/Waagencode (beginnt mit 2): gilt nur im jeweiligen Markt – keine Datenbankabfrage, damit nichts Falsches zugeordnet wird
  if (sc.kind === 'instore') { sc.view = { kind: 'notfound', reason: 'instore' }; setStatus(''); renderResult(); return; }
  const now = Date.now(); sc.times = sc.times.filter(t => now - t < RATE.windowMs);
  if (sc.times.length >= RATE.max) { const wait = Math.ceil((RATE.windowMs - (now - sc.times[0])) / 1000); return showError(`Kurze Pause: Open Food Facts erlaubt nur etwa 15 Abfragen pro Minute. Bitte in ${wait} Sekunden erneut versuchen.`, code); }
  if (navigator.onLine === false) return showError('Keine Internetverbindung. Bereits gespeicherte Produkte findest du auch offline; für neue Produkte ist Internet nötig.', code);
  setStatus(`Suche ${code} …`); $('#scan-result').innerHTML = '<p class="muted">Produkt wird gesucht …</p>';
  sc.times.push(now);
  const ctrl = new AbortController(); sc.ctrl = ctrl; const to = setTimeout(() => ctrl.abort(), 12000), run = sc.run;
  let res;
  try {
    const resp = await fetch(FS.lookupUrl(code), { signal: ctrl.signal, headers: { Accept: 'application/json' }, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (resp.status === 429 || resp.status === 503) throw Object.assign(new Error('busy'), { busy: true });
    if (!resp.ok && resp.status !== 404) throw Object.assign(new Error('http'), { http: resp.status });
    let json; try { json = await resp.json(); } catch (e) { throw Object.assign(new Error('json'), { http: resp.status }); }
    res = FS.parseOFF(json, code);
  } catch (e) {
    if (run !== sc.run) return;
    clearTimeout(to);
    return showError(e.name === 'AbortError' ? 'Die Produktdatenbank antwortet nicht (Zeitüberschreitung). Bitte erneut versuchen.'
      : e.busy ? 'Open Food Facts ist gerade überlastet oder das Abfragelimit ist erreicht. Bitte in einer Minute erneut versuchen.'
      : e.http ? `Die Produktdatenbank meldet einen Fehler (${e.http}). Bitte später erneut versuchen.`
      : 'Die Produktdatenbank ist nicht erreichbar. Prüfe die Internetverbindung und versuche es erneut.', code);
  }
  clearTimeout(to); if (run !== sc.run) return; sc.ctrl = null; setStatus('');
  if (res.status === 'error') return showError(res.message + ' Bitte erneut versuchen.', code);
  if (res.status === 'notfound') { sc.view = { kind: 'notfound', reason: 'db' }; renderResult(); return; }
  const prod = res.product, cands = FS.candidates(state.ingredients, prod), sure = FS.confident(cands);
  const noValues = !prod.ref || prod.nutrition.every(v => v == null);
  // Ziel: vorgewählte Zutat (aus „Makros fehlen“) > eindeutiger Namenstreffer > eigenes Produkt. Bestätigt wird immer per Tipp.
  sc.view = { kind: 'found', prod, cands, dest: sc.target || (sure ? sure.id : '__new'), noValues };
  // Nur ganz ohne passende Zutat, mit Werten und ohne Prüfhinweise wird direkt als eigenes Produkt gespeichert (mit Rückgängig)
  if (!sc.target && !cands.length && prod.name && !prod.checks.length && !noValues) saveScanned(prod, { targetId: '' }, true);
  else renderResult();
}
function showError(msg, code) { sc.retry = code; setStatus(''); sc.view = { kind: 'error', msg }; renderResult(); }

/* --- Speichern / Zusammenführen / Rückgängig --- */
/**
 * Passende Zutat vorhanden → Makros, Bezug und Barcode dort übernehmen (kein zweiter Eintrag).
 * Keine passende Zutat → neue Zutat „Mag ich“ mit dem Barcode als Kennung.
 */
function saveScanned(prod, opts, auto) {
  const dup = FS.findByBarcode(state.ingredients, prod.barcode);
  if (dup) { sc.view = { kind: 'existing', id: dup.id }; renderResult(); return; } // Dublette verhindern
  const snap = snapshot(), status = opts.status || 'like';
  const target = opts.targetId ? state.ingredients.find(i => i.id === opts.targetId && !i.product) : null;
  // Produktname bleibt der Produktname; die Kategorie ist nur Einordnung (nie Name)
  const ing = FS.toIngredient(prod, { ...opts, parent: null, status, date: today() });
  let replaced = '';
  if (target) {
    const prev = target.status; // Bewertung bleibt erhalten (nur „Unbekannt“ wird zu „Mag ich“)
    replaced = target.scan && target.scan.barcode !== prod.barcode ? FS.label({ name: target.scan.name, product: target.scan }) : target.nutSet ? 'deinen eingetragenen Werten' : '';
    FS.mergeInto(state, target, ing); target.status = prev === 'unknown' ? 'like' : prev; delete target.nutSet; delete target.ref;
  } else state.ingredients.push(ing);
  refresh();
  if (!save()) { restore(snap); refresh(); sc.view = { kind: 'error', msg: 'Speicher voll – nichts gespeichert. Bitte Sicherung exportieren und Bilder entfernen.' }; renderResult(); return; }
  const id = target ? target.id : ing.id;
  sc.undo = { snap, msg: target ? `Makros von „${FS.label(ing)}“ in „${target.name}“ übernommen.` : `„${FS.label(ing)}“ als „${FF.STATUS[status]}“ gespeichert.` };
  sc.view = { kind: 'existing', id, fresh: true, auto: !!auto, merged: target ? FS.label(ing) : '', replaced };
  renderResult(); if (ui.tab === 'ingredients') render();
}
/** Eigenständiges Produkt in seine zugeordnete Zutat zusammenführen. */
function mergeProduct(i) {
  const target = i && i.parent && state.ingredients.find(x => x.id === i.parent);
  if (!target) return false;
  if (target.status === 'dislike' && !confirm(`„${target.name}“ ist abgelehnt. Trotzdem zusammenführen und als „Mag ich“ markieren?`)) return false;
  const st = i.status; FS.mergeInto(state, target, i); target.status = st === 'dislike' ? target.status : 'like';
  return true;
}
function undoScan() {
  const u = sc.undo; if (!u) return;
  restore(u.snap); sc.undo = null; afterIngredientChange(); toast('Rückgängig gemacht.');
  if ($('#scanDialog').open) { sc.view = { kind: 'undone', msg: u.msg }; renderResult(); }
}

/* --- Ergebnis-Ansicht --- */
function valueFields(nut, extra, ref) {
  const f = (name, label, v, step = 'any') => `<label class="field">${label}<input name="${name}" type="number" inputmode="decimal" min="0" step="${step}" value="${v == null ? '' : v}" placeholder="unbekannt"></label>`;
  return `<fieldset><legend>Nährwerte je <select name="ref" aria-label="Bezugsgröße"><option value="g" ${ref === 'g' ? 'selected' : ''}>100 g</option><option value="ml" ${ref === 'ml' ? 'selected' : ''}>100 ml</option></select></legend>
    <div class="fgrid four">${f('kcal', 'Energie (kcal)', nut[0])}${f('kj', 'oder kJ', '')}${f('p', 'Protein (g)', nut[1])}${f('c', 'Kohlenhydrate (g)', nut[2])}${f('f', 'Fett (g)', nut[3])}${f('fiber', 'Ballaststoffe (g)', extra.fiber)}${f('sugar', 'Zucker (g)', extra.sugar)}${f('salt', 'Salz (g)', extra.salt)}</div>
    <small class="muted">Leere Felder bleiben „unbekannt“ und zählen nicht als 0. kJ wird mit ÷ 4,184 in kcal umgerechnet, falls kcal leer ist.</small></fieldset>`;
}
function metaFields(name, brand, category, parentId, withStatus, showParent = true) {
  return `<div class="fgrid"><label class="field span2">Name<input name="name" required maxlength="60" value="${esc(name)}"></label>
    <label class="field">Marke<input name="brand" maxlength="60" value="${esc(brand)}"></label>
    <label class="field">Kategorie<select name="category">${[...new Set([...FF.CATEGORIES, category])].map(c => `<option ${c === category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
    ${showParent ? `<label class="field span2">Makros übernehmen in (bestehende Zutat)<select name="parent">${parentOptions(parentId)}</select></label>` : ''}
    ${withStatus ? `<label class="field">Bewertung<select name="status">${Object.entries(FF.STATUS).filter(([v]) => v !== 'unknown').map(([v, t]) => `<option value="${v}" ${v === 'like' ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}</div>`;
}
function headCard(name, brand, image, sub) {
  return `<div class="pcard-head">${image ? `<img class="pimg" src="${esc(image)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : '<span class="pimg empty" aria-hidden="true">🛒</span>'}<div><h3>${esc(name || 'Ohne Namen')}</h3><p class="muted small">${sub}</p></div></div>`;
}
function nutTable(nut, extra, ref) {
  const rows = [['Energie', nut[0], ' kcal'], ['Protein', nut[1], ' g'], ['Kohlenhydrate', nut[2], ' g'], ['Fett', nut[3], ' g'], ['Ballaststoffe', extra.fiber, ' g'], ['Zucker', extra.sugar, ' g'], ['Salz', extra.salt, ' g']];
  return `<div class="nutri small-n">${rows.map(([l, v, u]) => `<span><b>${fmtVal(v, u)}</b><small>${l}</small></span>`).join('')}</div><p class="muted small">Je 100 ${esc(ref)}, „?“ = unbekannt. Angaben aus der Datenbank, ohne Gewähr.</p>`;
}
function renderResult() {
  const box = $('#scan-result'); if (!box) return;
  const v = sc.view; if (!v) { box.innerHTML = ''; return; }
  if (v.kind === 'error') { box.innerHTML = `<div class="notice warn">${esc(v.msg)}</div><div class="row-btns">${sc.retry ? '<button type="button" class="primary" data-action="scan-retry">Erneut versuchen</button>' : ''}<button type="button" data-action="scan-next">Anderen Barcode scannen</button></div>`; return; }
  if (v.kind === 'undone') { box.innerHTML = `<p class="notice small">Rückgängig gemacht: ${esc(v.msg)}</p>`; return; }
  if (v.kind === 'notfound') {
    const r = sc.read || {}, instore = v.reason === 'instore';
    const diag = `<div class="diag"><b>Diagnose</b><ul>
      <li>Kamera/Eingabe: <b>${esc(r.full || sc.code)}</b>${r.raw && r.raw.replace(/\D/g, '') !== r.full ? ` (Rohwert ${esc(r.raw)})` : ''}</li>
      <li>Format: ${esc(r.format || 'EAN')} · Prüfziffer gültig ✓</li>
      <li>Art: ${instore ? '<b>Händler-/Waagencode</b> (beginnt mit 2): nur in diesem Markt gültig, Preis bzw. Gewicht stecken im Code. Wiedererkennung über die Artikelnummer ' + esc(sc.code) : sc.kind === 'gs1' ? 'GS1 DataBar/GS1-128 mit Hersteller-GTIN' : 'Herstellercode (GTIN)'}</li>
      <li>Abfrage: ${instore ? 'keine – solche Codes stehen in keiner öffentlichen Datenbank; eine Suche könnte ein fremdes Produkt liefern' : `Open Food Facts mit ${esc(sc.code)} → <b>kein Eintrag</b>`}</li></ul>
      <p class="small">${instore ? 'Das ist der typische Fall bei Kaufland-Frischfleisch von der Waage oder mit Preisetikett. ' : 'Der Code ist gültig, das Produkt fehlt nur in der Datenbank. '}Ordne ihn einmal einer Zutat zu – danach erkennt FoodFlow jede Packung dieses Artikels sofort, auch offline.</p></div>`;
    const gens = state.ingredients.filter(x => !x.product).sort((a, b) => a.name.localeCompare(b.name, 'de'));
    if (!sc.assignTo && sc.target) sc.assignTo = sc.target;
    box.innerHTML = diag + `<div class="assign"><label class="field">Zutat für diesen Code<select data-change="assign-sel"><option value="">Bitte wählen …</option>${gens.map(g => `<option value="${esc(g.id)}" ${g.id === sc.assignTo ? 'selected' : ''}>${esc(g.name)}${FF.missingFields(g).length ? ' – Makros fehlen' : ''}</option>`).join('')}</select></label>
      <div class="row-btns tight"><button type="button" class="small primary" data-action="assign-code">Zuordnen</button><button type="button" class="small" data-action="label-code">📷 Etikett fotografieren</button><button type="button" class="small" data-action="values-code">✎ Werte eintippen</button></div>
      <p class="small muted">„Zuordnen“ ändert keine Nährwerte. Über Etikett oder Eintippen speicherst du Werte und Code zusammen.</p></div>`; return;
  }
  if (v.kind === 'found') {
    const p = v.prod, cands = v.cands || [];
    const opt = (val, label, sub) => `<label class="dest${v.dest === val ? ' on' : ''}"><input type="radio" name="dest" value="${esc(val)}" data-change="scan-dest" ${v.dest === val ? 'checked' : ''}><span><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</span></label>`;
    const tgt = sc.target && state.ingredients.find(i => i.id === sc.target);
    const list = [...(tgt && !cands.some(c => c.id === tgt.id) ? [{ id: tgt.id, name: tgt.name, how: 'gewählt', hasValues: FF.hasNutrition(tgt), otherBrand: tgt.scan ? [tgt.scan.name, tgt.scan.brand].filter(Boolean).join(' · ') : '', status: tgt.status }] : []), ...cands];
    const dests = list.map(c => opt(c.id, `Vorhandene Zutat ergänzen: „${esc(c.name)}“`, [
      c.how === 'gewählt' ? 'von dir ausgewählt' : c.how === 'name' ? 'Name passt' : '<span class="warn">nur die Kategorie passt – bitte prüfen</span>',
      c.otherBrand ? `<span class="warn">ersetzt die Werte von „${esc(c.otherBrand)}“ (andere Marke)</span>` : c.hasValues ? 'ersetzt die bisherigen Werte' : 'hat noch keine Makros',
      c.status === 'dislike' ? '<span class="warn">„Mag ich nicht“ bleibt bestehen</span>' : ''].filter(Boolean).join(' · ')));
    box.innerHTML = kindNote() + headCard(p.name, p.brand, p.image, [p.brand, p.quantity, 'EAN ' + p.barcode].filter(Boolean).map(esc).join(' · '))
      + (v.noValues ? '<div class="notice warn small"><b>Produkt gefunden, aber ohne Nährwerte in der Datenbank.</b> Trage sie unten ein oder fotografiere das Etikett.</div>' : nutTable(p.nutrition, p.extra, p.ref.unit))
      + (p.checks.length ? `<div class="notice warn small"><b>Bitte prüfen:</b>${p.checks.map(c => '<br>• ' + esc(c)).join('')}</div>` : '')
      + `<form id="scan-form" data-mode="found"><fieldset class="dests"><legend>Wohin gehört dieses Produkt?</legend>${dests.join('')}
          ${opt('__new', `Als eigenes Produkt anlegen: „${esc(p.name || 'Produkt ' + p.barcode)}“`, esc([p.brand, FS.suggestCategory(p.categories, null)].filter(Boolean).join(' · ')) + ' · Marken und Varianten bleiben getrennt')}</fieldset>
        <details ${v.noValues || p.checks.length ? 'open' : ''}><summary>Werte und Angaben prüfen oder korrigieren</summary>${metaFields(p.name, p.brand, FS.suggestCategory(p.categories, null), '', true, false)}${valueFields(p.nutrition, p.extra, p.ref ? p.ref.unit : (p.pack && p.pack.unit) || 'g')}</details>
        <div class="dlg-actions">${v.noValues ? '<button type="button" data-action="label-code">📷 Etikett</button>' : ''}<button class="primary">Übernehmen</button></div></form>`; return;
  }
  // gespeicherte Zutat (eigenständiges Produkt oder Zutat mit übernommenen Makros)
  const i = state.ingredients.find(x => x.id === v.id); if (!i) { box.innerHTML = ''; return; }
  const p = FS.info(i);
  if (!p) { // Code einer Zutat zugeordnet (z. B. Händlercode) – Werte stammen nicht aus einem Scan
    const conflict = sc.target && sc.target !== i.id ? imap.get(sc.target) : null;
    box.innerHTML = `<div class="notice ${v.fresh ? 'ok' : 'small'}"><b>${v.fresh ? '✓ ' : ''}Barcode ${esc(sc.code)} gehört zu „${esc(i.name)}“.</b> ${v.fresh ? '<button type="button" class="small" data-action="scan-undo">↶ Rückgängig</button>' : 'Es wurde nichts doppelt angelegt.'}</div>
      <p class="small">${valsLine(i)}</p>${FF.missingFields(i).length ? `<p class="warn small">Fehlt: ${esc(FF.missingFields(i).join(', '))}</p>${fillButtonsCode(i)}` : ''}
      ${conflict ? `<div class="notice small">Du wolltest „${esc(conflict.name)}“ ergänzen. <button type="button" class="small" data-action="merge-open" data-a="${esc(i.id)}" data-b="${esc(conflict.id)}">Beide zusammenführen…</button></div>` : ''}`;
    return;
  }
  const top = v.fresh ? `<div class="notice ok"><b>✓ ${v.merged ? `Makros von „${esc(v.merged)}“ in „${esc(i.name)}“ übernommen` : `„${esc(FS.label(i))}“ gespeichert`}</b> – „${esc(FF.STATUS[i.status])}“.${v.merged ? ' Kein doppelter Eintrag.' : v.auto ? ' Eigenes Produkt – keine passende Zutat vorhanden.' : ' Als eigenes Produkt angelegt – Marken und Varianten bleiben getrennt.'}${v.replaced ? ` Ersetzt die bisherigen Werte von „${esc(v.replaced)}“.` : ''} <button type="button" class="small" data-action="scan-undo">↶ Rückgängig</button></div>`
    : v.edit ? '' : `<div class="notice small">Dieser Barcode ist schon gespeichert${i.scan ? ` – seine Makros stecken in „${esc(i.name)}“` : ''}${i.status === 'dislike' ? '. <b>„Mag ich nicht“</b> – deine Ablehnung bleibt bestehen' : ` (${esc(FF.STATUS[i.status])})`}. Es wurde nichts doppelt angelegt.</div>`;
  box.innerHTML = kindNote() + top + headCard(i.name, p.brand, p.image, (i.scan ? `Makros aus „${esc(p.name || '')}“ · ` : '') + [p.brand, p.quantity, 'EAN ' + p.barcode].filter(Boolean).map(esc).join(' · '))
    + (FF.hasNutrition(i) ? nutTable(i.nutrition, p.extra, p.ref.unit) : '<p class="warn small">Nährwerte unbekannt – unten ergänzen.</p>')
    + (p.checks.length ? `<p class="small warn">⚠ ${p.checks.map(esc).join(' ')}</p>` : '')
    + (i.status === 'dislike' && !v.edit ? '<div class="row-btns"><button type="button" data-action="scan-like" data-id="' + esc(i.id) + '">Doch als „Mag ich“ markieren</button></div>' : '')
    + `<details ${v.edit ? 'open' : ''}><summary>Werte bearbeiten</summary><form id="scan-form" data-mode="edit" data-id="${esc(i.id)}">${metaFields(i.name, p.brand, i.category, i.parent || '', false, !!i.product)}${valueFields(i.nutrition, p.extra, p.ref.unit)}
      <div class="dlg-actions">${p.manual ? '' : '<button type="button" data-action="scan-refresh">Werte neu aus Datenbank laden</button>'}<button class="primary">Änderungen speichern</button></div></form></details>`;
}
/** Formularwerte lesen; leer = unbekannt (null). */
function readForm(f) {
  const d = new FormData(f), num = k => { const s = String(d.get(k) || '').trim().replace(',', '.'); if (!s) return null; const x = Number(s); return Number.isFinite(x) && x >= 0 ? x : NaN; };
  let kcal = num('kcal'); const kj = num('kj'); if (kcal == null && kj != null && !Number.isNaN(kj)) kcal = Math.round(kj / FS.KJ_PER_KCAL * 10) / 10;
  const nut = [kcal, num('p'), num('c'), num('f')], extra = { fiber: num('fiber'), sugar: num('sugar'), salt: num('salt') };
  if ([...nut, ...Object.values(extra), kj].some(x => Number.isNaN(x))) return { error: 'Bitte nur Zahlen ab 0 eintragen.' };
  return { name: String(d.get('name') || '').trim(), brand: String(d.get('brand') || '').trim(), category: String(d.get('category') || 'Sonstiges'), parent: String(d.get('parent') || ''), status: d.get('status') || 'like', ref: d.get('ref') === 'ml' ? 'ml' : 'g', nut, extra };
}
function submitScanForm(f) {
  const v = readForm(f); if (v.error) return toast(v.error);
  if (!v.name) return toast('Bitte einen Namen eintragen.');
  const issues = FS.plausibility({ kcal: v.nut[0], p: v.nut[1], c: v.nut[2], f: v.nut[3], ...v.extra });
  if (issues.length && !confirm('Diese Werte wirken unplausibel:\n\n• ' + issues.join('\n• ') + '\n\nTrotzdem speichern?')) return;
  const parent = v.parent ? imap.get(v.parent) : null, mode = f.dataset.mode;
  if (mode === 'edit') {
    const i = state.ingredients.find(x => x.id === f.dataset.id); if (!i) return;
    const snap = snapshot(), p = FS.info(i);
    const changedVals = JSON.stringify([i.nutrition, p.extra, p.ref.unit]) !== JSON.stringify([v.nut, { ...p.extra, ...v.extra }, v.ref]);
    i.name = v.name.slice(0, 60); p.brand = v.brand.slice(0, 60); i.category = v.category;
    i.nutrition = v.nut; p.extra = { ...p.extra, ...v.extra }; p.ref = { qty: 100, unit: v.ref }; p.refKnown = true;
    if (changedVals) { p.edited = true; p.checks = issues; }
    let target = null;
    if (i.product) { if (parent) i.parent = parent.id; else delete i.parent; if (parent && mergeProduct(i)) target = parent; }
    sc.undo = { snap, msg: target ? `„${FS.label(i)}“ in „${target.name}“ zusammengeführt.` : `„${i.name}“ geändert.` };
    afterIngredientChange(); toast(target ? `Zusammengeführt: Makros jetzt in „${target.name}“.` : `„${i.name}“ aktualisiert${changedVals ? ' – deine Korrektur wird nicht automatisch überschrieben' : ''}.`);
    sc.view = { kind: 'existing', id: target ? target.id : i.id, fresh: false, edit: !!(sc.view && sc.view.edit) }; renderResult(); return;
  }
  const base = mode === 'found' ? sc.view.prod : { barcode: sc.code, categories: [], image: '', quantity: '' };
  const prod = { ...base, name: v.name, brand: v.brand, nutrition: v.nut, extra: v.extra, ref: { qty: 100, unit: v.ref }, checks: issues };
  const changed = mode === 'found' && JSON.stringify([base.nutrition, base.ref && base.ref.unit]) !== JSON.stringify([v.nut, v.ref]);
  const dest = mode === 'found' ? String(new FormData(f).get('dest') || '__new') : (parent ? parent.id : '');
  const tgt = dest && dest !== '__new' ? state.ingredients.find(i => i.id === dest) : null;
  if (tgt && tgt.status === 'dislike' && !confirm(`„${tgt.name}“ hast du mit „Mag ich nicht“ bewertet. Trotzdem die Werte dort übernehmen? (Die Bewertung bleibt.)`)) return;
  saveScanned(prod, { targetId: tgt ? tgt.id : '', category: v.category, status: v.status, manual: mode === 'manual' }, false);
  const i = FS.findByBarcode(state.ingredients, sc.code), p = FS.info(i);
  if (p && (changed || mode === 'manual')) { p.edited = changed; p.refKnown = v.nut.some(x => x != null); save(); }
  afterIngredientChange();
}
async function refreshFromDb() {
  const v = sc.view, i = v && state.ingredients.find(x => x.id === v.id), p = FS.info(i); if (!p) return;
  if (p.edited && !confirm('Du hast diese Werte selbst korrigiert. Mit den Werten aus der Datenbank überschreiben?')) return;
  if (navigator.onLine === false) return toast('Keine Internetverbindung.');
  setStatus('Lade aktuelle Werte …');
  try {
    const r = await fetch(FS.lookupUrl(p.barcode), { headers: { Accept: 'application/json' }, credentials: 'omit', referrerPolicy: 'no-referrer' });
    const res = FS.parseOFF(await r.json(), p.barcode); setStatus('');
    if (res.status !== 'found') return toast('Produkt in der Datenbank nicht mehr gefunden.');
    const fresh = FS.toIngredient(res.product, { category: i.category, status: i.status, date: today() });
    const snap = snapshot();
    i.nutrition = fresh.nutrition; // Name, Kategorie, Bewertung, Zuordnung bleiben
    if (i.product) i.product = { ...fresh.product, brand: p.brand || fresh.product.brand };
    else i.scan = { ...fresh.product, name: fresh.name, brand: p.brand || fresh.product.brand };
    sc.undo = { snap, msg: 'Werte neu geladen.' };
    afterIngredientChange(); renderResult(); toast('Werte aus Open Food Facts übernommen.');
  } catch (e) { setStatus(''); toast('Die Produktdatenbank ist nicht erreichbar. Bitte später erneut versuchen.'); }
}
/** Aufräumen beim Schließen (✕, Esc, Hintergrund): Kamera aus, laufende Abfrage abbrechen. Mehrfachaufruf unschädlich. */
function scanCleanup() {
  if (sc.closed) return; sc.closed = true;
  sc.run++; stopCamera(); if (sc.ctrl) sc.ctrl.abort(); sc.ctrl = null;
  render();
  if (sc.undo) toastUndo(sc.undo.msg);
}
function closeScan() { const dlg = $('#scanDialog'); if (dlg.open) dlg.close(); scanCleanup(); }
$('#scanDialog').addEventListener('close', scanCleanup);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && sc.stream) { stopCamera(); setStatus('Kamera pausiert.'); camButtons('<button type="button" data-action="scan-camera">Kamera starten</button>'); } });
function toastUndo(text) {
  const t = toastHost(); t.innerHTML = `${esc(text)} <button type="button" class="small" data-action="scan-undo">↶ Rückgängig</button>`; t.classList.add('show');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => { t.classList.remove('show'); sc.undo = null; }, 8000);
}
Object.assign(actions, {
  'scan-open': () => openScan(null),
  'scan-edit': el => openScan(el.dataset.id),
  'scan-close': () => closeScan(),
  'scan-camera': () => { sc.view = null; renderResult(); startCamera(); },
  'scan-stop': () => { stopCamera(); $('#scan-cam').hidden = true; setStatus('Kamera aus.'); camButtons('<button type="button" data-action="scan-camera">Kamera starten</button>'); },
  'scan-next': () => { sc.view = null; renderResult(); $('#scan-manual').hidden = false; startCamera(); },
  'scan-retry': () => { if (sc.retry) lookup(sc.retry, { kind: sc.kind, kg: sc.kg }); },
  'scan-undo': () => { TOAST.classList.remove('show'); undoScan(); },
  'scan-refresh': () => refreshFromDb(),
  'scan-like': el => { const i = state.ingredients.find(x => x.id === el.dataset.id); if (i && confirm(`„${i.name}“ war abgelehnt. Wirklich als „Mag ich“ markieren?`)) { rate(i.id, 'like'); renderResult(); } },
  'scan-torch': async () => { if (!sc.track) return; const on = !sc.torch; try { await sc.track.applyConstraints({ advanced: [{ torch: on }] }); sc.torch = on; } catch (e) { toast('Licht lässt sich auf diesem Gerät nicht steuern.'); } camButtons(camControls()); },
  'scan-zoom': async () => { if (!sc.track) return; const z = sc.zoom > 1 ? Math.max(1, (sc.caps.zoom && sc.caps.zoom.min) || 1) : Math.min(2, sc.caps.zoom.max); try { await sc.track.applyConstraints({ advanced: [{ zoom: z }] }); sc.zoom = z; } catch (e) { toast('Zoom wird auf diesem Gerät nicht unterstützt.'); } camButtons(camControls()); },
  'merge-one': el => {
    const i = state.ingredients.find(x => x.id === el.dataset.id); if (!i) return;
    const snap = snapshot(), name = FS.label(i), target = imap.get(i.parent);
    if (!mergeProduct(i)) return;
    sc.undo = { snap, msg: `„${name}“ mit „${target.name}“ zusammengeführt.` };
    afterIngredientChange(); toastUndo(sc.undo.msg);
  },
  'merge-all': () => {
    const list = mergeable(); if (!list.length) return;
    if (!confirm(`${list.length} gescannte Produkte mit ihrer Zutat zusammenführen?\n\nDie Makros des Produkts ersetzen die Werte der Zutat, Rezepte nutzen danach die Zutat. Der doppelte Eintrag verschwindet. Rückgängig ist direkt danach möglich.`)) return;
    const snap = snapshot(); let n = 0;
    for (const i of list) { const t = state.ingredients.find(x => x.id === i.parent); if (t) { FS.mergeInto(state, t, i); t.status = i.status === 'dislike' ? t.status : 'like'; n++; } }
    sc.undo = { snap, msg: `${plural(n, 'Produkt', 'Produkte')} zusammengeführt.` };
    afterIngredientChange(); toastUndo(sc.undo.msg);
  }
});
changes.iparent = el => { const i = state.ingredients.find(x => x.id === el.dataset.id); if (i) { if (el.value) i.parent = el.value; else delete i.parent; afterIngredientChange(); } };
document.addEventListener('submit', e => {
  const fid = e.target.getAttribute('id');
  if (fid === 'scan-manual') {
    e.preventDefault(); const r = FS.readCode(e.target.code.value);
    if (!r) { setStatus('Ungültige Nummer: bitte alle Ziffern unter dem Strichcode eingeben (EAN-13: 13, EAN-8: 8, UPC: 12 Ziffern).'); return toast('Ungültige Nummer – Prüfziffer passt nicht.'); }
    stopCamera(); $('#scan-cam').hidden = true; sc.busy = true; camButtons('<button type="button" class="primary" data-action="scan-next">Nächstes Produkt scannen</button>'); e.target.code.value = ''; e.target.code.blur(); lookup(r.code, r);
  }
  if (fid === 'scan-form') { e.preventDefault(); submitScanForm(e.target); }
});

/* =====================================================================
   9.6 · Zusammenführen (Dialog), Werte eintragen, Etikett-Texterkennung
   ===================================================================== */
function valsLine(i) { return i ? (FF.hasNutrition(i) ? valuesLine(i) : 'keine Nährwerte') : ''; }
function openMerge(aId, bId) {
  ui.merge = { a: aId, b: bId || '', keep: null, values: null, status: null, category: null, name: null, q: '' };
  renderMerge(); const d = $('#mergeDialog'); if (!d.open) d.showModal();
}
function mergeDefaults(m) {
  const A = imap.get(m.a), B = imap.get(m.b); if (!A || !B) return;
  if (!m.keep) m.keep = FF.isBase(B.id) && !FF.isBase(A.id) ? 'b' : A.product && !B.product && !FF.isBase(A.id) ? 'b' : 'a';
  const K = m.keep === 'a' ? A : B, D = m.keep === 'a' ? B : A;
  if (!m.values) m.values = FF.hasNutrition(K) || !FF.hasNutrition(D) ? 'keep' : 'drop';
  if (!m.status) m.status = K.status === 'unknown' && D.status !== 'unknown' ? 'drop' : 'keep';
  if (!m.category) m.category = 'keep';
  if (!m.name) m.name = 'keep';
}
function renderMerge() {
  const m = ui.merge, dlg = $('#mergeDialog'), A = imap.get(m.a), B = m.b ? imap.get(m.b) : null;
  const head = `<div class="dlg-head"><h2 id="merge-title">Zutaten zusammenführen</h2><button type="button" class="icon-btn" data-action="merge-close" aria-label="Schließen">✕</button></div>`;
  if (!A) { dlg.innerHTML = head + '<p>Zutat nicht gefunden.</p>'; return; }
  if (!B) {
    const q = (m.q || '').toLowerCase(), opts = state.ingredients.filter(i => i.id !== A.id && (!q || (i.name + ' ' + (FS.info(i) ? FS.info(i).brand : '')).toLowerCase().includes(q))).slice(0, 30);
    dlg.innerHTML = head + `<p>Mit welcher Zutat soll „${esc(FS.label(A))}“ zusammengeführt werden?</p><input type="search" data-input="merge-q" value="${esc(m.q)}" placeholder="Zutat suchen" aria-label="Zweite Zutat suchen" class="wide">
      <div class="matches">${opts.map(i => `<button type="button" class="match" data-action="merge-pick" data-id="${esc(i.id)}">${esc(i.emoji || '')} ${esc(FS.label(i))} <small class="muted">${esc(kindOf(i))}</small></button>`).join('') || '<p class="muted small">Nichts gefunden.</p>'}</div>`;
    return;
  }
  mergeDefaults(m);
  const K = m.keep === 'a' ? A : B, D = m.keep === 'a' ? B : A;
  const bothBase = FF.isBase(A.id) && FF.isBase(B.id), lockA = FF.isBase(B.id) && !FF.isBase(A.id), lockB = FF.isBase(A.id) && !FF.isBase(B.id);
  const card = (i, side) => { const n = FS.usage(state, i.id).length, codes = [...(i.barcodes || []), ...(i.product ? [i.product.barcode] : [])]; return `<label class="mcard-pick${m.keep === side ? ' on' : ''}"><input type="radio" name="keep" value="${side}" data-change="merge-set" data-k="keep" ${m.keep === side ? 'checked' : ''} ${(side === 'a' && lockA) || (side === 'b' && lockB) ? 'disabled' : ''}>
      <span><strong>${esc(FS.label(i))}</strong><small>${esc(kindOf(i))} · ${esc(FF.STATUS[i.status])} · ${esc(i.category)}</small><small>${valsLine(i)}</small><small>${n ? 'in ' + plural(n, 'Rezept', 'Rezepten') : 'in keinem Rezept'}${codes.length ? ' · ' + plural(codes.length, 'Barcode', 'Barcodes') : ''}</small></span></label>`; };
  if (bothBase) { dlg.innerHTML = head + '<p class="notice warn">Beide sind Standardzutaten von FoodFlow und können nicht gelöscht werden. Bewerte die nicht benötigte stattdessen mit „Mag ich nicht“.</p>'; return; }
  const choice = (k, label, kv, dv) => kv === dv ? '' : `<fieldset class="choice"><legend>${label}</legend><label><input type="radio" name="${k}" value="keep" data-change="merge-set" data-k="${k}" ${m[k] === 'keep' ? 'checked' : ''}> ${kv}</label><label><input type="radio" name="${k}" value="drop" data-change="merge-set" data-k="${k}" ${m[k] === 'drop' ? 'checked' : ''}> ${dv}</label></fieldset>`;
  const recipes = FS.usage(state, D.id).length, codes = [...(D.barcodes || []), ...(D.product ? [D.product.barcode] : []), ...(D.scan ? [D.scan.barcode] : [])];
  dlg.innerHTML = head + `<p class="small muted">Wähle, welcher Eintrag bleibt. Der andere wird entfernt.</p><div class="mpick">${card(A, 'a')}${card(B, 'b')}</div>
    ${lockA || lockB ? '<p class="small muted">Standardzutaten bleiben immer erhalten.</p>' : ''}
    ${choice('values', 'Nährwerte', valsLine(K), valsLine(D))}${choice('status', 'Bewertung', esc(FF.STATUS[K.status]), esc(FF.STATUS[D.status]))}${choice('category', 'Kategorie', esc(K.category), esc(D.category))}
    ${!K.product && !FF.isBase(K.id) ? choice('name', 'Name', esc(K.name), esc(D.name)) : ''}
    <div class="notice small"><b>Ergebnis:</b><br>• Bleibt: „${esc(m.name === 'drop' && !K.product && !FF.isBase(K.id) ? D.name : K.name)}“ · entfernt: „${esc(FS.label(D))}“<br>• ${recipes ? `${plural(recipes, 'Rezept zeigt', 'Rezepte zeigen')} danach auf den bleibenden Eintrag. Mengen und Einheiten bleiben; steht dieselbe Zutat mit gleicher Einheit doppelt im Rezept, werden die Mengen addiert.` : 'Kein Rezept betroffen.'}<br>• Nährwerte: ${m.values === 'drop' ? 'vom entfernten Eintrag' : 'bleiben'} · ${codes.length ? `${plural(codes.length, 'Barcode wird', 'Barcodes werden')} übernommen (Scans finden danach den bleibenden Eintrag)` : 'keine Barcodes'}</div>
    <div class="dlg-actions"><button type="button" data-action="merge-close">Abbrechen</button><button type="button" class="primary" data-action="merge-do">Zusammenführen</button></div>`;
}
function doMerge() {
  const m = ui.merge, A = imap.get(m.a), B = imap.get(m.b); if (!A || !B) return;
  const K = m.keep === 'a' ? A : B, D = m.keep === 'a' ? B : A;
  if (FF.isBase(D.id)) return toast('Standardzutaten können nicht entfernt werden.');
  const snap = snapshot(), label = FS.label(D);
  const res = FS.mergeIngredients(state, K, D, { values: m.values, status: m.status, category: m.category, name: m.name });
  refresh(); FF.clean(state, catalog, today());
  if (!save()) { restore(snap); refresh(); return toast('Speichern fehlgeschlagen – nichts geändert.'); }
  $('#mergeDialog').close(); sc.undo = { snap, msg: `„${label}“ in „${K.name}“ zusammengeführt${res.recipes ? ` · ${plural(res.recipes, 'Rezept', 'Rezepte')} aktualisiert` : ''}.` };
  render(); toastUndo(sc.undo.msg);
}
function moveScan(fromId, toId) {
  const from = imap.get(fromId), to = imap.get(toId); if (!from || !to || !from.scan) return;
  const snap = snapshot(), base = FF.isBase(from.id) ? FF.baseIngredients().find(b => b.id === from.id) : null;
  to.nutrition = from.nutrition.slice(); to.scan = from.scan; to.barcodes = [...new Set([...(to.barcodes || []), ...(from.barcodes || [])])];
  delete to.nutSet; delete to.ref; if (to.status === 'unknown') to.status = from.status === 'dislike' ? 'unknown' : from.status;
  delete from.scan; delete from.barcodes; from.nutrition = base ? base.nutrition.slice() : [0, 0, 0, 0];
  refresh(); persist(); sc.undo = { snap, msg: `Makros von „${to.scan.name || 'Scan'}“ nach „${to.name}“ verschoben. „${from.name}“ hat wieder ${base ? 'seine Standardwerte' : 'keine Werte'}.` };
  render(); toastUndo(sc.undo.msg);
}

/* --- Werte eintragen (manuell oder aus Etikett) --- */
function openValues(opts) {
  const o = ui.vals = { id: opts.id || '', code: opts.code || '', nut: opts.nut || null, ref: opts.ref === undefined ? null : opts.ref, uncertain: opts.uncertain || [], note: opts.note || '', text: opts.text || '', from: opts.from || 'manual' };
  const i = o.id ? imap.get(o.id) : null;
  if (!o.nut && i) o.nut = i.nutrition && FF.hasNutrition(i) ? i.nutrition.slice() : [null, null, null, null];
  if (o.ref == null && i && FF.hasNutrition(i)) o.ref = FF.refOf(i).unit;
  const dlg = $('#valDialog'), un = k => o.uncertain.includes(k) ? ' class="unsure"' : '';
  const f = (name, label, v, k) => `<label class="field${o.uncertain.includes(k) ? ' unsure' : ''}">${label}${o.uncertain.includes(k) ? ' <b class="warn">prüfen</b>' : ''}<input name="${name}" type="number" inputmode="decimal" min="0" step="any" value="${v == null ? '' : v}" placeholder="unbekannt"></label>`;
  const targetSel = i ? `<p><b>${esc(FS.label(i))}</b> <small class="muted">${esc(kindOf(i))}</small></p>`
    : `<label class="field">Für welche Zutat?<select name="target" required><option value="">Bitte wählen …</option><option value="__new">+ Neue Zutat anlegen</option>${state.ingredients.filter(x => !x.product).sort((a, b) => a.name.localeCompare(b.name, 'de')).map(x => `<option value="${esc(x.id)}">${esc(x.name)}${FF.missingFields(x).length ? ' – Makros fehlen' : ''}</option>`).join('')}</select></label>
      <label class="field">Name (nur bei neuer Zutat)<input name="newname" maxlength="60" placeholder="z. B. Hähnchenbrustfilet K-Purland"></label>`;
  dlg.innerHTML = `<form id="val-form"><div class="dlg-head"><h2 id="val-title">${o.from === 'label' ? 'Erkannte Werte prüfen' : 'Nährwerte eintragen'}</h2><button type="button" class="icon-btn" data-action="val-close" aria-label="Schließen">✕</button></div>
    ${targetSel}${o.code ? `<p class="small muted">Barcode ${esc(o.code)} wird dieser Zutat zugeordnet.</p>` : ''}
    ${o.note ? `<div class="notice small">${o.note}</div>` : ''}
    <fieldset><legend>Werte je <select name="ref" required aria-label="Bezugsmenge"${un('ref')}>${o.ref ? '' : '<option value="">bitte wählen</option>'}<option value="g" ${o.ref === 'g' ? 'selected' : ''}>100 g</option><option value="ml" ${o.ref === 'ml' ? 'selected' : ''}>100 ml</option></select>${o.uncertain.includes('ref') ? ' <b class="warn">prüfen</b>' : ''}</legend>
      <div class="fgrid four">${f('kcal', 'Energie (kcal)', o.nut[0], 'kcal')}${f('p', 'Eiweiß (g)', o.nut[1], 'p')}${f('c', 'Kohlenhydrate (g)', o.nut[2], 'c')}${f('f', 'Fett (g)', o.nut[3], 'f')}</div>
      <small class="muted">Leer = unbekannt. 0 = echter Wert 0. Werte immer von der Spalte „je 100 g/ml“ übernehmen.</small></fieldset>
    ${o.text ? `<details><summary>Erkannter Text</summary><pre class="ocr">${esc(o.text)}</pre></details>` : ''}
    <div class="dlg-actions"><button type="button" data-action="val-close">Abbrechen</button><button class="primary">Speichern</button></div></form>`;
  if (!dlg.open) dlg.showModal();
}
function submitValues(form) {
  const o = ui.vals, d = new FormData(form), num = k => { const s = String(d.get(k) || '').trim().replace(',', '.'); if (!s) return null; const x = Number(s); return Number.isFinite(x) && x >= 0 ? x : NaN; };
  const nut = [num('kcal'), num('p'), num('c'), num('f')], ref = d.get('ref');
  if (nut.some(Number.isNaN)) return toast('Bitte nur Zahlen ab 0 eintragen.');
  if (!ref) return toast('Bitte wählen, ob die Werte je 100 g oder je 100 ml gelten.');
  if (nut.every(v => v == null)) return toast('Bitte mindestens einen Wert eintragen.');
  const issues = FS.plausibility({ kcal: nut[0], p: nut[1], c: nut[2], f: nut[3] });
  if (issues.length && !confirm('Diese Werte wirken unplausibel:\n\n• ' + issues.join('\n• ') + '\n\nTrotzdem speichern?')) return;
  const snap = snapshot(); let i = o.id ? state.ingredients.find(x => x.id === o.id) : null;
  if (!i) {
    const t = d.get('target');
    if (!t) return toast('Bitte eine Zutat wählen.');
    if (t === '__new') {
      const name = String(d.get('newname') || '').trim(); if (!name) return toast('Bitte einen Namen für die neue Zutat eintragen.');
      if (state.ingredients.some(x => x.name.toLocaleLowerCase('de') === name.toLocaleLowerCase('de'))) return toast('Diese Zutat gibt es schon – bitte in der Liste wählen.');
      i = { id: 'custom-' + Date.now().toString(36), name: name.slice(0, 60), category: 'Sonstiges', emoji: '✳', nutrition: [null, null, null, null], status: 'like' };
      state.ingredients.push(i);
    } else i = state.ingredients.find(x => x.id === t);
  }
  if (!i) return;
  const p = FS.info(i);
  i.nutrition = nut;
  if (p) { p.ref = { qty: 100, unit: ref }; p.refKnown = true; p.edited = true; p.checks = issues; }
  else { i.nutSet = true; if (ref === 'ml') i.ref = { qty: 100, unit: 'ml' }; else delete i.ref; }
  if (o.code && !FS.findByBarcode(state.ingredients, o.code)) i.barcodes = [...new Set([...(i.barcodes || []), o.code])].slice(-30);
  refresh();
  if (!save()) { restore(snap); refresh(); return toast('Speicher voll – nichts gespeichert.'); }
  $('#valDialog').close(); if ($('#scanDialog').open) { sc.view = { kind: 'existing', id: i.id, fresh: false }; renderResult(); }
  render(); sc.undo = { snap, msg: `Nährwerte für „${i.name}“ gespeichert${o.code ? ' · Barcode zugeordnet' : ''}.` }; toastUndo(sc.undo.msg);
}

/* --- Etikett fotografieren: Texterkennung im Browser (Tesseract.js, Open Source) --- */
const OCR_LIB = { src: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js', integrity: 'sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F' };
let ocrWorker = null;
function openLabel(id, code) {
  ui.label = { id: id || '', code: code || '' };
  const i = id ? imap.get(id) : null, dlg = $('#valDialog');
  let consent = false; try { consent = localStorage.getItem('foodflow-ocr-ok') === '1'; } catch (e) { /* egal */ }
  dlg.innerHTML = `<div class="dlg-head"><h2 id="val-title">Nährwerttabelle fotografieren</h2><button type="button" class="icon-btn" data-action="val-close" aria-label="Schließen">✕</button></div>
    ${i ? `<p>Für: <b>${esc(FS.label(i))}</b></p>` : ''}
    <p class="small">Fotografiere die Tabelle „Nährwerte je 100 g“ gerade und formatfüllend, ohne Spiegelung. FoodFlow liest Energie, Fett, Kohlenhydrate, Eiweiß und die Bezugsmenge – du prüfst alles vor dem Speichern.</p>
    ${consent ? '' : '<div class="notice small"><b>Einmalig nötig:</b> Die Texterkennung (Tesseract.js, Open Source) wird beim ersten Mal von cdn.jsdelivr.net geladen, etwa 5–15 MB, danach meist aus dem Browser-Speicher. <b>Kostenlos, kein Konto.</b> Das Foto bleibt auf deinem Gerät und wird nirgends hochgeladen.</div>'}
    <label class="btn primary file-btn wide">📷 Foto aufnehmen oder wählen<input type="file" accept="image/*" capture="environment" data-change="label-file" class="visually-hidden"></label>
    <p id="ocr-status" class="small muted" aria-live="polite"></p>
    <div class="dlg-actions"><button type="button" data-action="values-for" data-id="${esc(id || '')}" data-code="${esc(code || '')}">Lieber selbst eintippen</button></div>`;
  if (!dlg.open) dlg.showModal();
}
function loadOCR() {
  if (window.Tesseract) return Promise.resolve();
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = OCR_LIB.src; s.integrity = OCR_LIB.integrity; s.crossOrigin = 'anonymous'; s.referrerPolicy = 'no-referrer'; s.onload = res; s.onerror = () => { s.remove(); rej(new Error('lib')); }; document.head.append(s); });
}
/** Foto verkleinern, in Graustufen mit mehr Kontrast – hilft der Texterkennung bei Folienverpackungen. */
async function prepImage(file) {
  const src = window.createImageBitmap ? await createImageBitmap(file) : await loadImage(file);
  const scale = Math.min(1, 1800 / Math.max(src.width, src.height)), c = document.createElement('canvas');
  c.width = Math.round(src.width * scale); c.height = Math.round(src.height * scale);
  const ctx = c.getContext('2d'); ctx.drawImage(src, 0, 0, c.width, c.height); if (src.close) src.close();
  const img = ctx.getImageData(0, 0, c.width, c.height), d = img.data;
  for (let k = 0; k < d.length; k += 4) { const g = 0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2], v = Math.max(0, Math.min(255, (g - 128) * 1.5 + 128)); d[k] = d[k + 1] = d[k + 2] = v; }
  ctx.putImageData(img, 0, 0); return c;
}
async function runLabel(file) {
  const st = t => { const el = $('#ocr-status'); if (el) el.textContent = t; };
  const L = ui.label || {};
  if (!file) return;
  if (file.type && !/^image\//.test(file.type)) return st('Bitte ein Foto (JPG, PNG, HEIC) wählen.');
  try {
    st('Texterkennung wird geladen …'); await loadOCR();
    try { localStorage.setItem('foodflow-ocr-ok', '1'); } catch (e) { /* egal */ }
    st('Foto wird vorbereitet …'); const canvas = await prepImage(file);
    if (!ocrWorker) { st('Sprachdaten werden geladen (einmalig) …'); ocrWorker = await window.Tesseract.createWorker('deu'); }
    st('Text wird erkannt …'); const { data } = await ocrWorker.recognize(canvas);
    const r = FS.parseLabel(data.text);
    if (!r.found.length) { st('In diesem Foto wurde keine Nährwerttabelle erkannt. Bitte näher und gerader fotografieren oder die Werte eintippen.'); return; }
    const LBL = { kcal: 'Energie', p: 'Eiweiß', c: 'Kohlenhydrate', f: 'Fett' };
    const missing = ['kcal', 'p', 'c', 'f'].filter(k => r[k] == null).map(k => LBL[k] + (r.raw && r.raw[k] != null ? ` (gelesen „${r.raw[k]}“ – unmöglich)` : ''));
    openValues({ id: L.id, code: L.code, nut: [r.kcal, r.p, r.c, r.f], ref: r.ref, uncertain: r.uncertain, from: 'label', text: data.text,
      note: `Erkannt: ${4 - missing.length} von 4 Werten${missing.length ? ` – <b>nicht sicher erkannt: ${esc(missing.join(', '))}</b> (bleibt leer, bitte von der Verpackung eintragen)` : ''}. Gelb markierte Felder bitte mit der Verpackung vergleichen.` });
  } catch (e) { st('Die Texterkennung konnte nicht geladen werden (Internet nötig beim ersten Mal) oder das Foto war nicht lesbar. Du kannst die Werte eintippen.'); }
}

Object.assign(actions, {
  itab: el => { ui.itab = el.dataset.v; ui.ipage = 0; render(); },
  'miss-all': () => { ui.missAll = !ui.missAll; render(); },
  'miss-view': el => { ui.missView = el.dataset.v; render(); },
  'ign-on': el => setIgnore(el.dataset.id, true),
  'ign-off': el => setIgnore(el.dataset.id, false),
  'merge-open': el => openMerge(el.dataset.a, el.dataset.b),
  'merge-pick': el => { ui.merge.b = el.dataset.id; renderMerge(); },
  'merge-close': () => $('#mergeDialog').close(),
  'merge-do': () => doMerge(),
  'move-scan': el => moveScan(el.dataset.a, el.dataset.b),
  'dupe-ok': el => { state.dupeOk = [...new Set([...(state.dupeOk || []), el.dataset.key])].slice(-500); if (el.dataset.keep) { const i = imap.get(el.dataset.keep); if (i) i.keepScan = true; } persist(); render(); },
  'values-for': el => { const id = el.dataset.id || '', code = el.dataset.code || ''; openValues({ id, code }); },
  'label-for': el => openLabel(el.dataset.id),
  'label-open': () => openLabel('', ''),
  'label-code': () => openLabel(sc.assignTo || '', sc.code),
  'values-code': () => openValues({ id: sc.assignTo || '', code: sc.code }),
  'val-close': () => $('#valDialog').close(),
  'scan-for': el => openScan(null, el.dataset.id),
  'assign-code': () => assignCode()
});
changes['merge-set'] = el => { ui.merge[el.dataset.k] = el.value; if (el.dataset.k === 'keep') { ui.merge.values = ui.merge.status = ui.merge.category = ui.merge.name = null; } renderMerge(); };
changes['label-file'] = el => { const f = el.files[0]; el.value = ''; runLabel(f); };
changes['icat-sel'] = el => { ui.icat = el.value; ui.ipage = 0; $('#ing-list').innerHTML = ingredientList(); };
changes['assign-sel'] = el => { sc.assignTo = el.value; };
changes.iunit = el => {
  const i = state.ingredients.find(x => x.id === el.dataset.id); if (!i) return;
  const v = Number(String(el.value).replace(',', '.')); i.units = { ...(i.units || {}) };
  if (el.value === '' || !(v > 0)) delete i.units[el.dataset.k]; else i.units[el.dataset.k] = Math.min(5000, v);
  if (!Object.keys(i.units).length) delete i.units; persist(); refresh(); toast('Umrechnung gespeichert – Rezepte rechnen neu.');
};
inputs['merge-q'] = el => { ui.merge.q = el.value; const pos = el.selectionStart; renderMerge(); const n = $('[data-input=merge-q]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } };
document.addEventListener('submit', e => { if (e.target.id === 'val-form') { e.preventDefault(); submitValues(e.target); } });

/** Unbekannten oder Händlercode einer vorhandenen Zutat zuordnen – erfindet keine Werte. */
function assignCode() {
  const i = state.ingredients.find(x => x.id === sc.assignTo);
  if (!i) return toast('Bitte zuerst eine Zutat wählen.');
  const dup = FS.findByBarcode(state.ingredients, sc.code); if (dup) { sc.view = { kind: 'existing', id: dup.id }; renderResult(); return; }
  const snap = snapshot();
  if (i.product) { toast('Gescannte Produkte haben schon einen eigenen Barcode – bitte eine allgemeine Zutat wählen.'); return; }
  i.barcodes = [...new Set([...(i.barcodes || []), sc.code])].slice(-30); refresh();
  if (!save()) { restore(snap); refresh(); return toast('Speichern fehlgeschlagen.'); }
  sc.undo = { snap, msg: `Barcode ${sc.code} → „${i.name}“.` };
  sc.view = { kind: 'existing', id: i.id, fresh: true, assigned: true }; renderResult(); render();
}
/** 9.7 · Zutat bewusst von der Makroberechnung ausschließen bzw. wieder berücksichtigen (rückgängig machbar). Werte bleiben unverändert. */
function setIgnore(id, on) {
  const i = state.ingredients.find(x => x.id === id); if (!i) return;
  const snap = snapshot();
  if (on) i.ignore = true; else delete i.ignore;
  refresh(); if (!save()) { restore(snap); refresh(); return toast('Speichern fehlgeschlagen.'); }
  sc.undo = { snap, msg: on ? `„${i.name}“ wird bei der Makroberechnung ignoriert.` : `„${i.name}“ zählt wieder bei der Makroberechnung.` };
  render(); toastUndo(sc.undo.msg);
}
function fillButtonsCode(i) { return `<div class="row-btns tight"><button type="button" class="small primary" data-action="label-for" data-id="${esc(i.id)}">📷 Etikett</button><button type="button" class="small" data-action="values-for" data-id="${esc(i.id)}">✎ Werte eintippen</button></div>`; }
changes['scan-dest'] = el => { if (sc.view) sc.view.dest = el.value; $$('#scan-form .dest').forEach(l => l.classList.toggle('on', l.querySelector('input').checked)); };
loadBundledPacks();

window.FoodFlow = { get state() { return state; }, ui, render, version: APP_VERSION, scan: sc };
render();
