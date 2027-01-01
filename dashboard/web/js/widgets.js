/* DayFlow · Inhalt der zusätzlichen Kacheln für die Startseite (die Schul- und Essenskacheln stehen in views-today.js). */
(function (root) {
'use strict';
const DF = root.DF;
const { esc, icon, nf, meter, time, longDate, plural, inDays, WD } = DF.ui;
const V = DF.views;
const L = DF.layout, I = DF.bodyInfo;
const card = (cls, label, head, body) => `<section class="card ${cls}" aria-label="${esc(label)}">${head}${body}</section>`;
const head = (ic, title, extra) => `<div class="card-h"><h2>${icon(ic)}${esc(title)}</h2>${extra || ''}</div>`;
const goto = (group, label) => `<button type="button" class="btn quiet small" data-action="body-open" data-group="${group}">${esc(label)} ${icon('right')}</button>`;

/* ---------- Körper ---------- */
V.painList = function (ctx) {
  const day = ctx.df.body.log[ctx.today] || {};
  return Object.entries(day).map(([g, p]) => ({ group: g, l: p.l || 0, r: p.r || 0, max: Math.max(p.l || 0, p.r || 0) })).sort((a, b) => b.max - a.max);
};
const sideWord = p => (p.l && p.r ? 'beidseitig' : p.l ? 'links' : 'rechts');
function body(ctx) {
  const list = V.painList(ctx);
  const chips = list.length
    ? list.slice(0, 3).map(p => `<button type="button" class="chip pain p${p.max}" data-action="body-open" data-group="${p.group}">${icon('bolt')}${esc(I.GROUPS[p.group].title)} ${sideWord(p)}: ${I.PAIN[p.max].toLowerCase()}</button>`).join('')
    : '<span class="holo-hint">Klick auf einen Muskel</span>';
  return `<section class="card w-body" aria-label="3D-Körper"><div class="holo-slot" data-holo-slot></div>
    <div class="holo-top"><h2>${icon('body')}Körper</h2><button type="button" class="holo-btn" data-action="nav" data-view="body" aria-label="Körper groß öffnen" title="Groß öffnen">${icon('expand')}</button></div>
    <div class="holo-chips">${chips}</div></section>`;
}
function recovery(ctx) {
  const FF = root.FF, y = DF.tt.addDays(ctx.today, -1);
  const tr = k => !!(ctx.food && FF.isTraining(ctx.food.state, k));
  const done = ctx.df.body.done[ctx.today] || [];
  const items = I.recovery({ training: tr(ctx.today), yesterdayTraining: tr(y), log: ctx.df.body.log[ctx.today], hour: ctx.now.getHours() });
  const n = items.filter(i => done.includes(i.id)).length;
  return card('w-recovery', 'Regeneration heute', head('heart', 'Regeneration heute', `<span class="chip num">${n} von ${items.length}</span>`),
    `<div class="recs">${items.map(i => { const on = done.includes(i.id); return `<div class="rec${on ? ' done' : ''}"><button type="button" class="tick" data-action="rec-done" data-id="${i.id}" aria-pressed="${on}" aria-label="${esc(i.title)} ${on ? 'nicht mehr abhaken' : 'abhaken'}">${icon('check')}</button><div><b>${i.tone ? `<span class="st ${i.tone}">${icon('bolt')}</span>` : ''}${esc(i.title)}</b><p>${esc(i.text)}</p>${i.group ? goto(i.group, 'Schmerzbild ansehen') : ''}</div></div>`; }).join('')}</div>`);
}
function muscle(ctx) {
  const days = DF.tt.daysBetween('2026-01-01', ctx.today), k = I.ORDER[((days * 7) % I.ORDER.length + I.ORDER.length) % I.ORDER.length], g = I.GROUPS[k];
  return card('w-muscle', 'Muskel des Tages', head('body', 'Muskel des Tages'),
    `<div class="w-title">${esc(g.title)}</div><p class="w-text">${esc(g.text)}</p><p class="w-text"><b>${esc(g.regen[0][0])}:</b> ${esc(g.regen[0][1])}</p><div class="card-f"><span>${plural(DF.bodyParts.ofGroup(k).length, 'Muskel', 'Muskeln')} im Modell</span>${goto(k, 'Im Hologramm')}</div>`);
}
function sleep(ctx) {
  const s = ctx.df.tools.sleep, h = s[ctx.today] || 0;
  const days = Array.from({ length: 7 }, (_, i) => DF.tt.addDays(ctx.today, i - 6));
  const vals = days.map(d => s[d] || 0).filter(Boolean), avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  const hm = x => `${Math.floor(x)}:${String(Math.round(x % 1 * 60)).padStart(2, '0')}`;
  return card('w-sleep', 'Schlaf', head('moon', 'Schlaf', avg ? `<span class="muted num">Schnitt ${hm(avg)} h</span>` : ''),
    `<div class="stepper"><button type="button" class="icon-btn" data-action="sleep" data-n="-0.25" aria-label="Viertelstunde weniger">${icon('minus')}</button><div class="big num">${h ? hm(h) : '–:––'}<small>h letzte Nacht</small></div><button type="button" class="icon-btn" data-action="sleep" data-n="0.25" aria-label="Viertelstunde mehr">${icon('plus')}</button></div>
    <div class="bars" role="img" aria-label="Letzte sieben Nächte: ${days.map(d => `${WD[DF.ui.wdOf(d)]} ${s[d] ? hm(s[d]) + ' Stunden' : 'keine Angabe'}`).join(', ')}">${days.map(d => `<div class="bar${s[d] >= 8 ? ' ok' : ''}${d === ctx.today ? ' today' : ''}"><i style="height:${Math.min(100, (s[d] || 0) / 10 * 100)}%"></i><span>${WD[DF.ui.wdOf(d)]}</span></div>`).join('')}<em style="bottom:calc(18px + (100% - 18px) * .8)"><span>8 h</span></em></div>`);
}

/* ---------- Ernährung ---------- */
function water(ctx) {
  const t = ctx.df.tools, n = t.water[ctx.today] || 0, goal = t.waterGoal;
  return card('w-water', 'Trinken', head('drop', 'Trinken', `<span class="muted num">Ziel ${nf(goal * 0.25, 2)} l</span>`),
    `<div class="stepper"><button type="button" class="icon-btn" data-action="water" data-n="-1" aria-label="Ein Glas weniger"${n ? '' : ' disabled'}>${icon('minus')}</button><div class="big num">${nf(n * 0.25, 2)}<small>Liter</small></div><button type="button" class="icon-btn" data-action="water" data-n="1" aria-label="Ein Glas mehr">${icon('plus')}</button></div>
    <div class="glasses" aria-hidden="true">${Array.from({ length: Math.max(goal, n) }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>
    <div class="card-f"><span>${n >= goal ? 'Ziel erreicht' : `Noch ${plural(goal - n, 'Glas', 'Gläser')} mit 250 ml`}</span><span class="inline-b"><button type="button" class="btn quiet small" data-action="water-goal" data-n="-1" aria-label="Ziel senken">Ziel −</button><button type="button" class="btn quiet small" data-action="water-goal" data-n="1" aria-label="Ziel erhöhen">Ziel +</button></span></div>`);
}

/* ---------- Spiel ---------- */
function level(ctx) {
  const g = ctx.g, lv = g.level, s = g.streak;
  if (!ctx.game) return card('w-level', 'Level und Serie', head('trophy', 'Level und Serie'), `<div class="empty">${icon('trophy')}<span>Die Spielelemente sind in den Einstellungen ausgeschaltet.</span></div>`);
  return card('w-level', 'Level und Serie', head('trophy', 'Level und Serie'),
    `<button type="button" class="lvl-big" data-action="nav" data-view="progress"><span class="lv">${lv.level}</span><span><b>${esc(lv.name)}</b><small>${nf(g.xp)} XP, noch ${nf(lv.to - g.xp)} bis Level ${lv.level + 1}</small></span></button>${meter(g.xp - lv.from, lv.to - lv.from, { label: 'Fortschritt zum nächsten Level' })}
    <div class="duo"><div>${icon('flame')}<b class="num">${s.current}</b><small>${s.current === 1 ? 'Tag' : 'Tage'} Serie</small></div><div>${icon('crown')}<b class="num">${s.best}</b><small>Rekord</small></div></div>`);
}

/* ---------- Werkzeuge ---------- */
function todo(ctx) {
  const list = ctx.df.tools.todos, open = list.filter(t => !t.done), done = list.filter(t => t.done);
  const row = t => `<div class="todo${t.done ? ' done' : ''}"><button type="button" class="tick" data-action="todo-done" data-id="${t.id}" aria-pressed="${!!t.done}" aria-label="${esc(t.text)} ${t.done ? 'wieder öffnen' : 'abhaken'}">${icon('check')}</button><span>${esc(t.text)}</span><button type="button" class="x" data-action="todo-del" data-id="${t.id}" aria-label="${esc(t.text)} löschen">${icon('x')}</button></div>`;
  return card('w-todo', 'Aufgaben', head('check', 'Aufgaben', open.length ? `<span class="count">${open.length}</span>` : ''),
    `<div class="todo-add"><input class="field" data-todo-input maxlength="200" placeholder="Neue Aufgabe" aria-label="Neue Aufgabe"><button type="button" class="icon-btn" data-action="todo-add" aria-label="Aufgabe hinzufügen">${icon('plus')}</button></div>
    <div class="todos">${[...open, ...done].map(row).join('') || '<p class="w-text">Noch nichts eingetragen.</p>'}</div>${done.length ? `<div class="card-f"><span>${plural(done.length, 'Aufgabe', 'Aufgaben')} erledigt</span><button type="button" class="btn quiet small" data-action="todo-clear">Erledigte löschen</button></div>` : ''}`);
}
function note(ctx, w) {
  const d = ctx.df.home.data[w.id];
  return card('w-note', 'Notiz', head('note', 'Notiz'), `<textarea class="note-area" data-note="${w.id}" maxlength="5000" placeholder="Schreib etwas auf …" aria-label="Notiz">${esc(d ? d.text : '')}</textarea>`);
}
const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
V.timerLeft = t => (!t ? 0 : t.end ? Math.max(0, Math.ceil((t.end - Date.now()) / 1000)) : t.left);
V.timerText = t => (t ? mmss(V.timerLeft(t)) : '25:00');
function timer(ctx) {
  const t = ctx.df.tools.timer, run = !!(t && t.end), R = 54, C = 2 * Math.PI * R, part = t ? V.timerLeft(t) / t.total : 1;
  return card('w-timer', 'Fokus-Timer', head('clock', 'Fokus-Timer', `<span class="chip${t && t.mode === 'pause' ? ' ok' : ''}">${t && t.mode === 'pause' ? 'Pause' : 'Lernen'}</span>`),
    `<div class="ring-wrap"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="${R}"/><circle class="on" data-timer-ring cx="60" cy="60" r="${R}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - part)).toFixed(1)}"/></svg><b class="num" data-timer-text>${V.timerText(t)}</b></div>
    <div class="center">${run ? `<button type="button" class="btn ghost small" data-action="timer-pause">Anhalten</button>` : `<button type="button" class="btn small" data-action="timer-start">${t && t.left ? 'Weiter' : 'Start'}</button>`}${t ? '<button type="button" class="btn quiet small" data-action="timer-reset">Zurück</button>' : ''}</div>
    ${t ? '' : `<div class="center">${[[25, 'focus', '25 min'], [45, 'focus', '45 min'], [5, 'pause', '5 min Pause']].map(([m, mode, label]) => `<button type="button" class="chip tap" data-action="timer-start" data-n="${m}" data-v="${mode}">${label}</button>`).join('')}</div>`}`);
}
function count(ctx, w) {
  let d = ctx.df.home.data[w.id], auto = false;
  if (!d || !d.date) {
    const x = ctx.T && ctx.T.exams.find(e => !e.cancelled && e.date >= ctx.today);
    if (x) { d = { title: `${x.kind || 'Arbeit'} ${x.subject}`, date: x.date }; auto = true; }
  }
  const edit = `<button type="button" class="icon-btn mini" data-action="count-edit" data-id="${w.id}" aria-label="Countdown bearbeiten">${icon('pen')}</button>`;
  if (!d || !d.date) return card('w-count', 'Countdown', head('flag', 'Countdown', edit), '<p class="w-text">Trage ein Datum ein, zum Beispiel deinen nächsten Wettkampf.</p>');
  const n = DF.tt.daysBetween(ctx.today, d.date);
  return card('w-count', 'Countdown', head('flag', 'Countdown', edit), `<div class="big num">${n < 0 ? 'vorbei' : n === 0 ? 'heute' : n}${n > 0 ? `<small>${n === 1 ? 'Tag' : 'Tage'}</small>` : ''}</div><div class="w-title s">${esc(d.title || 'Mein Ziel')}</div><p class="w-text">${esc(longDate(d.date))}${auto ? ', nächste Arbeit' : ''}</p>`);
}
function clock(ctx) {
  return card('w-clock', 'Uhr', '', `<div class="big num">${time(ctx.now)}</div><p class="w-text">${esc(longDate(ctx.today))}</p>`);
}

V.WIDGETS = {
  hero: c => V.hero(c), tt: c => V.ttCard(c), exams: c => V.examsCard(c), week: c => V.weekCard(c), food: c => V.foodCard(c), quests: c => V.quests(c),
  body, recovery, muscle, sleep, water, level, todo, note, timer, count, clock
};

/* ---------- Dialoge ---------- */
V.gallery = function (ctx) {
  const list = ctx.df.home.widgets, has = t => list.some(w => w.type === t), full = list.length >= L.MAX;
  const cats = L.CATS.map(cat => `<h3>${cat}</h3><div class="gal">${Object.entries(L.TYPES).filter(([, t]) => t.cat === cat).map(([k, t]) => {
    const on = !t.multi && has(k);
    return `<button type="button" class="gal-item${on ? ' on' : ''}" data-action="w-add" data-type="${k}"${on || full ? ' disabled' : ''}><span class="qi">${icon(t.icon)}</span><span><b>${esc(t.title)}</b><small>${esc(t.desc)}</small></span><span class="gal-st">${on ? icon('check') : icon('plus')}</span></button>`;
  }).join('')}</div>`).join('');
  return `<h2>Modul hinzufügen</h2><p class="sub">Klick auf ein Modul, es landet unten auf der Startseite. ${full ? `Mehr als ${L.MAX} Module gehen nicht.` : ''}</p>${cats}<div class="modal-actions"><button type="button" class="btn" data-action="close">Fertig</button></div>`;
};
V.templates = () => `<h2>Vorlagen</h2><p class="sub">Ersetzt die Anordnung. Notizen, Aufgaben und Einträge bleiben erhalten.</p><div class="choices">${Object.entries(L.TEMPLATES).map(([k, t]) => `<button type="button" class="choice" data-action="w-template" data-v="${k}"><span class="tpl" aria-hidden="true">${t.list.slice(0, 7).map(s => `<i style="grid-column:span ${s.split(':')[1]}"></i>`).join('')}</span><span><b>${t.title}</b><small>${t.desc}</small></span></button>`).join('')}</div>`;
V.countDialog = (id, d) => `<h2>Countdown</h2><p class="sub">Ohne Datum zeigt die Kachel automatisch die nächste Arbeit.</p>
  <div class="form"><label>Worauf wartest du?<input class="field" id="cdTitle" maxlength="60" value="${esc(d ? d.title : '')}" placeholder="Zum Beispiel Wettkampf"></label><label>Datum<input class="field" id="cdDate" type="date" value="${esc(d ? d.date : '')}"></label></div>
  <div class="modal-actions"><button type="button" class="btn ghost" data-action="close">Abbrechen</button><button type="button" class="btn" data-action="count-save" data-id="${id}">Speichern</button></div>`;
})(typeof window !== 'undefined' ? window : globalThis);
