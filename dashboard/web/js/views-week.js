/* DayFlow · Ansicht „Stundenplan“: Wochenraster mit Änderungen, Arbeiten und Zeitstrahl; Detail-Dialoge. */
(function (root) {
'use strict';
const DF = root.DF;
const { esc, icon, chip, time, longDate, shortDate, midDate, plural, WD, WD_LONG, inDays } = DF.ui;
const V = DF.views = DF.views || {};
const PX = 1.12; // Pixel je Minute

const mins = d => d.getHours() * 60 + d.getMinutes();

/** Überlappende Termine nebeneinander legen (Spuren je Gruppe). */
function lanes(items) {
  const sorted = items.slice().sort((a, b) => a.start - b.start || b.end - a.end);
  let group = null, groupEnd = 0;
  const groups = [];
  for (const it of sorted) {
    if (!group || it.start >= groupEnd) { group = []; groups.push(group); groupEnd = 0; }
    group.push(it); groupEnd = Math.max(groupEnd, +it.end);
  }
  for (const g of groups) {
    const ends = [];
    for (const it of g) {
      let i = ends.findIndex(e => e <= +it.start);
      if (i < 0) { i = ends.length; ends.push(0); }
      ends[i] = +it.end; it.lane = i;
    }
    for (const it of g) it.lanes = ends.length;
  }
  return sorted;
}

V.weekStart = function (ctx) {
  if (ctx.weekStart) return ctx.weekStart;
  const mon = DF.tt.mondayOf(ctx.today);
  return DF.tt.weekday(ctx.today) >= 5 ? DF.tt.addDays(mon, 7) : mon;
};

function grid(ctx, monday) {
  const T = ctx.T, days = DF.tt.weekDays(T, monday);
  const cols = days.filter((d, i) => i < 5 || d.lessons.length || d.exams.length);
  const timed = [];
  for (const d of cols) {
    for (const l of d.lessons) timed.push(l);
    for (const x of d.exams) if (!x.allDay) timed.push(x);
  }
  let from = 7 * 60 + 30, to = 15 * 60 + 30;
  if (timed.length) {
    from = Math.min(...timed.map(e => mins(e.start)));
    to = Math.max(...timed.map(e => mins(e.end) || 24 * 60));
    from = Math.floor((from - 10) / 30) * 30; to = Math.ceil((to + 10) / 30) * 30;
  }
  const height = Math.round((to - from) * PX);
  const y = m => Math.round((m - from) * PX);
  let axis = '';
  const lines = [];
  for (let h = Math.ceil(from / 60) * 60; h <= to; h += 60) {
    axis += `<span style="top:${y(h)}px">${String(h / 60).padStart(2, '0')}:00</span>`;
    lines.push(`<div class="tt-line" style="top:${y(h)}px"></div>`);
  }
  const heads = cols.map(d => {
    const i = DF.tt.weekday(d.key), isToday = d.key === ctx.today;
    const allDay = d.exams.filter(x => x.allDay).map(x => `<button type="button" class="chip ${x.cancelled ? 'bad' : 'exam'}" data-action="exam" data-id="${esc(x.id)}" style="border:0">${icon(x.cancelled ? 'x' : 'exam')}${esc(x.subject)}</button>`).join('');
    return `<div class="tt-dh${isToday ? ' today' : ''}"><small>${WD[i]}${isToday ? ' · heute' : ''}</small><b>${DF.ui.parseKey(d.key).getDate()}.</b>${allDay ? `<div class="allday">${allDay}</div>` : ''}</div>`;
  }).join('');
  const now = ctx.now, nowMin = mins(now);
  const body = cols.map(d => {
    const items = d.lessons.map(l => ({ start: l.start, end: l.end, l })).concat(d.exams.filter(x => !x.allDay).map(x => ({ start: x.start, end: x.end, x })));
    const blocks = lanes(items).map(it => {
      const top = y(mins(it.start)), h = Math.max(26, y(mins(it.end) || 24 * 60) - top - 3);
      const w = 100 / it.lanes, left = it.lane * w;
      const pos = `top:${top}px;height:${h}px;left:calc(${left.toFixed(2)}% + 4px);width:calc(${w.toFixed(2)}% - 8px);right:auto`;
      if (it.x) {
        const x = it.x;
        const lines = h < 60 ? `<span class="bm">${esc(x.kind || 'Arbeit')} · ${time(x.start)}</span>` : `<span class="bm">${esc(x.kind || 'Arbeit')}</span><span class="bm">${time(x.start)}${x.room ? ' · ' + esc(x.room) : ''}</span>`;
        return `<button type="button" class="blk exam${x.cancelled ? ' cancelled' : ''}" style="${pos}" data-action="exam" data-id="${esc(x.id)}" aria-label="${esc(`${x.kind || 'Arbeit'} ${x.subject}, ${time(x.start)} bis ${time(x.end)}${x.cancelled ? ', abgesagt' : ''}`)}">${icon(x.cancelled ? 'x' : 'exam', 'tag')}<b>${esc(x.subject)}</b>${lines}</button>`;
      }
      const l = it.l, live = l.start <= now && now < l.end && l.kind !== 'cancelled';
      const tag = l.kind === 'cancelled' ? icon('x', 'tag') : l.kind === 'changed' ? icon('swap', 'tag') : l.kind === 'exam' ? icon('exam', 'tag') : '';
      const status = l.kind === 'cancelled' ? ', Entfall' : l.kind === 'changed' ? ', Änderung' : l.kind === 'exam' ? ', Prüfung' : '';
      const lines = h < 60 ? `<span class="bm">${l.room ? esc(l.room) + ' · ' : ''}${time(l.start)}</span>` : `<span class="bm">${time(l.start)}–${time(l.end)}</span>${l.room ? `<span class="bm">${esc(l.room)}</span>` : ''}`;
      return `<button type="button" class="blk ${l.kind !== 'normal' ? l.kind : ''}${live ? ' now' : ''}${l.end <= now ? ' past' : ''}" style="${pos}" data-action="lesson" data-id="${esc(l.id)}" aria-label="${esc(`${l.subject}, ${time(l.start)} bis ${time(l.end)}${l.room ? ', Raum ' + l.room : ''}${status}`)}">${tag}<b>${esc(l.subject)}</b>${lines}</button>`;
    }).join('');
    const nowLine = d.key === ctx.today && nowMin >= from && nowMin <= to ? `<div class="now-line" style="top:${y(nowMin)}px" aria-hidden="true"></div>` : '';
    return `<div class="tt-col${d.key === ctx.today ? ' today' : ''}" style="height:${height}px">${lines.join('')}${blocks}${nowLine}</div>`;
  }).join('');
  return `<div class="tt" style="--cols:${cols.length}"><div></div>${heads}<div class="tt-axis" style="height:${height}px">${axis}</div>${body}</div>`;
}

function changesCard(ctx, monday) {
  const sun = DF.tt.addDays(monday, 6);
  const list = ctx.T.lessons.filter(l => l.date >= monday && l.date <= sun && (l.kind === 'cancelled' || l.kind === 'changed'));
  const rows = list.map(l => {
    const kind = l.kind === 'cancelled' ? ['bad', 'x', 'Entfall'] : ['chg', 'swap', 'Änderung'];
    const what = l.kind === 'cancelled' ? 'Entfall' : (l.changes[0] || l.info[0] || 'Änderung');
    return `<button type="button" class="chg-item" data-action="lesson" data-id="${esc(l.id)}"><span class="mark ${kind[0]}" title="${kind[2]}">${icon(kind[1])}</span><span style="min-width:0"><b>${esc(l.subject)}</b><small>${WD[DF.tt.weekday(l.date)]} ${time(l.start)} · ${esc(what)}</small></span></button>`;
  }).join('');
  return `<section class="card"><div class="card-h"><h2>${icon('swap')}Änderungen</h2>${list.length ? `<span class="count">${list.length}</span>` : ''}</div>${rows ? `<div class="chg-list">${rows}</div>` : `<div class="empty">${icon('check')}<span>Keine Änderungen in dieser Woche.</span></div>`}</section>`;
}
function examsList(ctx) {
  const list = ctx.T.exams.filter(x => x.date >= ctx.today && (!x.cancelled || DF.tt.daysBetween(ctx.today, x.date) <= 14)).slice(0, 8);
  return `<section class="card"><div class="card-h"><h2>${icon('exam')}Arbeiten</h2></div>${list.length ? `<div class="exams">${list.map(x => V.examRow(x, ctx)).join('')}</div>` : `<div class="empty">${icon('check')}<span>Keine Arbeiten eingetragen.</span></div>`}</section>`;
}

V.week = function (ctx) {
  const monday = V.weekStart(ctx), sun = DF.tt.addDays(monday, 6);
  const range = monday.slice(0, 7) === sun.slice(0, 7) ? `${DF.ui.parseKey(monday).getDate()}.–${midDate(sun)}` : `${shortDate(monday)} – ${shortDate(sun)}`;
  const nav = `<div class="week-nav"><button type="button" class="icon-btn" data-action="week-step" data-n="-7" aria-label="Vorige Woche">${icon('left')}</button><button type="button" class="btn ghost small" data-action="week-step" data-n="0">Aktuelle Woche</button><button type="button" class="icon-btn" data-action="week-step" data-n="7" aria-label="Nächste Woche">${icon('right')}</button></div>`;
  const head = `<div class="page-head"><div><h1>Stundenplan</h1><div class="sub"><span>KW ${V.isoWeek(monday)} · ${esc(range)} ${sun.slice(0, 4)}</span>${V.feedStatus(ctx)}</div></div>${ctx.T ? nav : ''}</div>`;
  if (!ctx.T) {
    return `<div class="view-in">${head}<section class="card"><div class="empty" style="padding:48px 10px">${icon('week')}<b>Noch kein Stundenplan verbunden</b><span>Kopiere die Adresse deines Stundenplan-Kalenders aus Apple Kalender und füge sie in den Einstellungen ein.</span><div class="inline" style="justify-content:center"><button type="button" class="btn" data-action="nav" data-view="settings">Adresse eintragen</button><button type="button" class="btn ghost" data-action="demo-on">Beispieldaten ansehen</button></div></div></section></div>`;
  }
  const days = DF.tt.weekDays(ctx.T, monday);
  const any = days.some(d => d.lessons.length || d.exams.length);
  const brk = DF.tt.breakAhead(ctx.T, ctx.now);
  const main = any ? grid(ctx, monday)
    : `<div class="empty" style="padding:56px 10px">${icon(brk && monday <= brk.end && sun >= brk.start ? 'palm' : 'coffee')}<b>${brk && monday <= brk.end && sun >= brk.start ? 'Ferien' : 'Kein Unterricht in dieser Woche'}</b><span>${monday > (ctx.T.last || '') ? 'Der Stundenplan reicht noch nicht so weit.' : ''}</span></div>`;
  const legend = any ? `<div class="legend">${chip('bad', 'Entfall', 'x')}${chip('chg', 'Änderung', 'swap')}${chip('exam', 'Arbeit', 'exam')}</div>` : '';
  return `<div class="view-in">${head}
    <div class="tt-wrap"><section class="card tt-card" aria-label="Wochenplan">${main}${legend}</section>
    <div class="side-list">${changesCard(ctx, monday)}${examsList(ctx)}</div></div>
  </div>`;
};

/* ---------- Dialoge ---------- */
V.lessonModal = function (l, ctx) {
  const units = DF.tt.units(l);
  const rows = [];
  if (l.room) rows.push(['Raum', l.room]);
  if (l.teacher) rows.push(['Lehrkraft', l.teacher]);
  for (const c of l.changes) { const i = c.indexOf(':'); rows.push([c.slice(0, i), c.slice(i + 1).trim()]); }
  for (const c of l.info) { const i = c.indexOf(':'); rows.push(i > 0 && i < 20 ? [c.slice(0, i), c.slice(i + 1).trim()] : ['Hinweis', c]); }
  return `<h2>${esc(l.subject)}</h2><p class="sub">${esc(longDate(l.date))} · ${time(l.start)}–${time(l.end)} (${plural(units, 'Stunde', 'Stunden')})</p>
    ${V.statusChip(l) ? `<p>${V.statusChip(l)}</p>` : ''}
    ${rows.length ? `<dl class="kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}
    <div class="modal-actions"><button type="button" class="btn ghost" data-action="goto-week" data-key="${l.date}">Woche ansehen</button><button type="button" class="btn" data-action="close">Schließen</button></div>`;
};
V.examModal = function (x, ctx) {
  const days = DF.tt.daysBetween(ctx.today, x.date);
  const rows = [['Art', x.kind || 'Arbeit'], ['Zeit', x.allDay ? 'ganztägig' : `${time(x.start)}–${time(x.end)}`]];
  if (x.room) rows.push(['Raum', x.room]);
  if (x.teacher) rows.push(['Lehrkraft', x.teacher]);
  for (const n of x.notes) rows.push(['Inhalt', n]);
  const studied = !!ctx.df.game.study[ctx.today];
  const study = !x.cancelled && days >= 0 && days <= 7
    ? `<button type="button" class="btn${studied ? ' ghost' : ''}" data-action="study" aria-pressed="${studied}">${icon('book')}${studied ? 'Heute gelernt ✓' : 'Heute dafür gelernt'}</button>` : '';
  return `<h2>${esc(x.subject)}</h2><p class="sub">${esc(longDate(x.date))} · ${days >= 0 ? esc(inDays(days)) : 'vorbei'}</p>
    <p>${x.cancelled ? chip('bad', 'abgesagt', 'x') : chip('exam', x.kind || 'Arbeit', 'exam')}</p>
    <dl class="kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    <div class="modal-actions">${study}<button type="button" class="btn ghost" data-action="close">Schließen</button></div>`;
};
})(typeof window !== 'undefined' ? window : globalThis);
