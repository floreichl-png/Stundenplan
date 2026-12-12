/* DayFlow · Ansicht „Heute“: Jetzt-Karte, Tagesquests, Stundenplan des Tages, Essen, Arbeiten, Woche. */
(function (root) {
'use strict';
const DF = root.DF;
const { esc, icon, nf, meter, chip, time, longDate, shortDate, inDays, duration, greeting, plural, WD } = DF.ui;
const V = DF.views = DF.views || {};

/* ---------- gemeinsame Teile ---------- */
V.feedStatus = function (ctx) {
  const f = ctx.feed;
  if (f.mode === 'none') return '';
  if (f.mode === 'demo') return `<span class="status stale"><span class="dot"></span>Beispieldaten</span>`;
  const btn = `<button type="button" data-action="refresh" title="Stundenplan neu laden" aria-label="Stundenplan neu laden">${icon('refresh')}</button>`;
  const when = f.updated ? V.stamp(f.updated, ctx) : '';
  if (f.status === 'loading') return `<span class="status loading"><span class="dot"></span>Wird geladen …${btn}</span>`;
  if (f.status === 'error') return `<span class="status error" title="${esc(f.error)}"><span class="dot"></span>Stundenplan nicht erreichbar${btn}</span>`;
  if (f.status === 'stale') return `<span class="status stale" title="${esc(f.error)}"><span class="dot"></span>Offline · Stand ${esc(when)}${btn}</span>`;
  return `<span class="status"><span class="dot"></span>Stand ${esc(when)}${btn}</span>`;
};
V.stamp = function (ms, ctx) {
  const d = new Date(ms), key = DF.tt.dateKey(d);
  if (key === ctx.today) return time(d);
  if (key === DF.tt.addDays(ctx.today, -1)) return 'gestern ' + time(d);
  return DF.ui.dotDate(key) + ' ' + time(d);
};
V.player = function (ctx) {
  if (!ctx.game) return '';
  const g = ctx.g, lv = g.level, s = g.streak;
  const streakTitle = s.current ? `Serie: ${s.current} ${s.current === 1 ? 'Tag' : 'Tage'} in Folge alle Mahlzeiten abgehakt (Rekord ${s.best})` : 'Serie: startet, sobald du alle Mahlzeiten eines Tages abhakst';
  return `<div class="player">
    <button type="button" class="pill streak" data-action="nav" data-view="progress" title="${esc(streakTitle)}">${icon('flame', 'fl')}<span class="num">${s.current}</span><span class="muted">${s.current === 1 ? 'Tag' : 'Tage'}</span></button>
    <button type="button" class="pill" data-action="nav" data-view="progress" title="${esc(`Level ${lv.level} · ${lv.name}: ${nf(g.xp)} XP, noch ${nf(lv.to - g.xp)} XP bis Level ${lv.level + 1}`)}"><span class="lv">${lv.level}</span><span>${esc(lv.name)}</span>${meter(g.xp - lv.from, lv.to - lv.from, { thin: true, label: 'Fortschritt zum nächsten Level' })}</button>
  </div>`;
};
function lessonMeta(l) {
  const bits = [];
  if (l.kind === 'cancelled') return `<span class="st bad">${icon('x')}Entfall</span>` + (l.room ? `<span>${icon('pin')}${esc(l.room)}</span>` : '');
  const room = l.changes.find(c => c.startsWith('Raumänderung:'));
  const sub = l.changes.find(c => c.startsWith('Vertretung für:'));
  if (room) bits.push(`<span class="st chg">${icon('swap')}Raum ${esc(room.slice(13).trim())}</span>`);
  else if (l.room) bits.push(`<span>${icon('pin')}${esc(l.room)}</span>`);
  if (sub) bits.push(`<span class="st chg">${icon('swap')}Vertretung${l.teacher ? ': ' + esc(l.teacher) : ''}</span>`);
  else if (l.teacher) bits.push(`<span>${icon('person')}${esc(l.teacher)}</span>`);
  if (l.kind === 'changed' && !room && !sub) bits.unshift(`<span class="st chg">${icon('swap')}Geändert</span>`);
  if (l.kind === 'exam') bits.unshift(`<span class="st exam">${icon('exam')}Prüfung</span>`);
  return bits.join('');
}
V.lessonMeta = lessonMeta;
function heroMeta(l) {
  const bits = [];
  if (l.room) bits.push(`<span>${icon('pin')}${esc(l.room)}</span>`);
  if (l.teacher) bits.push(`<span>${icon('person')}${esc(l.teacher)}</span>`);
  for (const c of l.changes) bits.push(`<span class="st chg">${icon('swap')}${esc(c)}</span>`);
  return bits.join('');
}
V.statusChip = function (l) {
  if (l.kind === 'cancelled') return chip('bad', 'Entfall', 'x');
  if (l.kind === 'changed') return chip('chg', 'Änderung', 'swap');
  if (l.kind === 'exam') return chip('exam', 'Prüfung', 'exam');
  return '';
};

/* ---------- Jetzt ---------- */
function bigDuration(min) {
  if (min < 60) return `${min}<small>min</small>`;
  const h = Math.floor(min / 60), m = min % 60;
  return `${h}<small>h</small>${m ? ` ${String(m).padStart(2, '0')}<small>min</small>` : ''}`;
}
function todayChips(ctx) {
  const T = ctx.T, list = DF.tt.lessonsOn(T, ctx.today), out = [];
  const c = list.filter(l => l.kind === 'cancelled').length, ch = list.filter(l => l.kind === 'changed').length;
  if (c) out.push(chip('bad', plural(c, 'Entfall', 'Entfälle') + ' heute', 'x'));
  if (ch) out.push(chip('chg', plural(ch, 'Änderung', 'Änderungen') + ' heute', 'swap'));
  for (const x of T.exams.filter(e => e.date === ctx.today && !e.cancelled)) out.push(chip('exam', `${x.kind || 'Arbeit'} heute: ${x.subject}`, 'exam'));
  return out.length ? `<div class="hero-chips">${out.join('')}</div>` : '';
}
/** Tagesleiste: alle Stunden eines Tages als Zeitstrahl, laufende Stunde mit Fortschritt. */
function strip(ctx, key, label) {
  const items = V.dayItems(ctx.T, key);
  if (!items.length) return '';
  const t0 = Math.min(...items.map(i => +i.start)), t1 = Math.max(...items.map(i => +i.end)), span = Math.max(1, t1 - t0);
  const now = +ctx.now;
  const blocks = items.map(it => {
    const left = (it.start - t0) / span * 100, width = (it.end - it.start) / span * 100;
    const pos = `left:${left.toFixed(2)}%;width:calc(${width.toFixed(2)}% - 3px)`;
    if (it.type === 'exam') {
      const x = it.x;
      return `<button type="button" class="sb exam${x.cancelled ? ' cancelled' : ''}" style="${pos}" data-action="exam" data-id="${esc(x.id)}" title="${esc(`${time(x.start)} ${x.kind || 'Arbeit'} ${x.subject}`)}"><span>${esc(x.subject)}</span></button>`;
    }
    const l = it.l, live = l.kind !== 'cancelled' && +l.start <= now && now < +l.end;
    let cls = 'sb', style = pos;
    if (l.kind === 'cancelled') cls += ' cancelled';
    else if (live) { const p = ((now - l.start) / (l.end - l.start) * 100).toFixed(1); cls += ' now'; style += `;background:linear-gradient(90deg,var(--accent) ${p}%,color-mix(in srgb,var(--accent) 50%,transparent) ${p}%)`; }
    else if (+l.end <= now) cls += ' done';
    if (l.kind === 'changed') cls += ' changed';
    const status = l.kind === 'cancelled' ? ' (Entfall)' : l.kind === 'changed' ? ' (Änderung)' : '';
    return `<button type="button" class="${cls}" style="${style}" data-action="lesson" data-id="${esc(l.id)}" title="${esc(`${time(l.start)}–${time(l.end)} ${l.subject}${l.room ? ' · ' + l.room : ''}${status}`)}"><span>${esc(l.subject)}</span></button>`;
  }).join('');
  const marker = key === ctx.today && now >= t0 && now <= t1 ? `<span class="strip-now" style="left:${((now - t0) / span * 100).toFixed(2)}%" aria-hidden="true"></span>` : '';
  const act = items.filter(i => i.type === 'lesson' && i.l.kind !== 'cancelled');
  const units = act.reduce((a, i) => a + DF.tt.units(i.l), 0);
  return `<div class="strip"><div class="strip-h"><span><b>${esc(label)}</b> · ${plural(units, 'Stunde', 'Stunden')}</span><span class="num">${time(new Date(t0))} – ${time(new Date(t1))}</span></div><div class="strip-track">${blocks}${marker}</div></div>`;
}
function restOfDay(ctx, n) {
  const left = DF.tt.lessonsOn(ctx.T, ctx.today).filter(l => l.kind !== 'cancelled' && l.start > ctx.now && l !== n.next);
  const end = n.lastEnd ? time(n.lastEnd) : '';
  if (!left.length) return end ? `Danach frei · Schluss um <b>${end}</b>` : '';
  return `Danach noch ${plural(left.length, 'Stunde', 'Stunden')} · Schluss um <b>${end}</b>`;
}
V.hero = function (ctx) {
  const T = ctx.T;
  if (!T) {
    return `<section class="card hero a-hero" aria-label="Stundenplan">
      <div class="eyebrow">${icon('week')}Stundenplan</div>
      <div class="hero-title" style="margin-top:10px">Verbinde deinen Stundenplan</div>
      <div class="hero-meta"><span>Einmal die Kalender-Adresse aus Apple Kalender einfügen – oder DayFlow erst mit Beispieldaten ansehen.</span></div>
      <div class="hero-next"><button type="button" class="btn" data-action="nav" data-view="settings">${icon('link')}Adresse eintragen</button><button type="button" class="btn ghost" data-action="demo-on">Beispieldaten ansehen</button></div>
    </section>`;
  }
  const n = DF.tt.nowNext(T, ctx.now);
  let eyebrow = '', title = '', meta = '', fig = '', bar = '', next = '';
  if (n.state === 'during') {
    const l = n.current;
    eyebrow = `<span class="live" aria-hidden="true"></span>Jetzt`;
    title = esc(l.subject); meta = heroMeta(l);
    fig = `<b>${n.minutesLeft}<small>min</small></b><span>noch · bis ${time(l.end)}</span>`;
    bar = strip(ctx, ctx.today, 'Heute');
    next = n.next ? `Danach <b>${time(n.next.start)} ${esc(n.next.subject)}</b>${n.next.room ? ' · ' + esc(n.next.room) : ''}` : 'Letzte Stunde – danach frei';
  } else if (n.state === 'break' || n.state === 'before') {
    const l = n.next;
    eyebrow = n.state === 'break' ? `${icon('coffee')}Pause` : n.minutesUntil <= 60 ? `${icon('clock')}Gleich` : `${icon('today')}Heute zuerst`;
    title = esc(l.subject); meta = heroMeta(l);
    bar = strip(ctx, ctx.today, 'Heute');
    fig = n.minutesUntil <= 180 ? `<b>${bigDuration(n.minutesUntil)}</b><span>bis ${time(l.start)}</span>` : `<b>${time(l.start)}</b><span>Beginn</span>`;
    next = restOfDay(ctx, n);
  } else {
    const brk = DF.tt.breakAhead(T, ctx.now);
    const holiday = brk && brk.start <= ctx.today && ctx.today <= brk.end;
    const weekend = DF.tt.weekday(ctx.today) >= 5;
    if (n.state === 'after') { eyebrow = `${icon('check')}Schule geschafft`; title = 'Für heute geschafft'; }
    else if (holiday) { eyebrow = `${icon('palm')}Ferien`; title = 'Schöne Ferien'; }
    else if (weekend) { eyebrow = `${icon('today')}Wochenende`; title = 'Schönes Wochenende'; }
    else { eyebrow = `${icon('today')}Heute frei`; title = 'Kein Unterricht heute'; }
    const nd = n.nextDay;
    if (nd) {
      const label = DF.glance.dayLabel(ctx.today, nd.key);
      meta = `<span>${icon('week')}${esc(label)}: ${plural(nd.count, 'Stunde', 'Stunden')}, zuerst ${esc(nd.first.subject)}${nd.first.room ? ' · ' + esc(nd.first.room) : ''}</span>`;
      fig = `<b>${time(nd.first.start)}</b><span>${esc(label)}</span>`;
      if (DF.tt.daysBetween(ctx.today, nd.key) <= 7) bar = strip(ctx, nd.key, label);
    } else meta = '<span>Im Stundenplan ist gerade nichts Weiteres eingetragen.</span>';
    if (holiday) next = `Ferien bis <b>${esc(longDate(brk.end))}</b>`;
    else if (n.state === 'after') next = `Heute ${plural(DF.tt.lessonsOn(T, ctx.today).filter(l => l.kind !== 'cancelled').reduce((a, l) => a + DF.tt.units(l), 0), 'Schulstunde', 'Schulstunden')} geschafft`;
  }
  return `<section class="card hero a-hero" aria-label="Jetzt">
    <div class="eyebrow">${eyebrow}</div>
    <div class="hero-main"><div style="min-width:0"><div class="hero-title">${title}</div><div class="hero-meta">${meta}</div></div>${fig ? `<div class="hero-fig">${fig}</div>` : ''}</div>
    ${todayChips(ctx)}${bar}
    ${next ? `<div class="hero-next">${icon('right')}<span>${next}</span></div>` : ''}
  </section>`;
};

/* ---------- Tagesquests ---------- */
const QUEST_ICON = { meals: 'check', protein: 'bolt', study: 'book', plan: 'week' };
V.quests = function (ctx) {
  const g = ctx.g, game = ctx.game;
  const items = g.quests.map(q => {
    const reward = game && q.xp ? `<span class="xp">${q.done ? icon('check') : '+'}${nf(q.xp)} XP</span>` : '';
    const action = q.action === 'study'
      ? `<button type="button" class="btn small${q.done ? ' ghost' : ''}" data-action="study" aria-pressed="${q.done}">${q.done ? 'Gelernt ✓' : 'Gelernt'}</button>`
      : q.action === 'food' && !q.done ? `<button type="button" class="btn quiet small" data-action="food-day" data-key="${ctx.today}" aria-label="In FoodFlow öffnen">${icon('right')}</button>` : '';
    return `<div class="quest${q.done ? ' done' : ''}">
      <div class="qi">${icon(q.done ? 'check' : QUEST_ICON[q.id] || 'star')}</div>
      <div style="min-width:0"><div class="qt">${esc(q.title)}</div><div class="qd">${esc(q.detail)}</div>${meter(q.progress * 100, 100, { thin: true, label: q.title })}</div>
      <div class="qx">${reward}${action}</div>
    </div>`;
  }).join('');
  const s = g.streak, todayXp = g.today ? g.today.xp : 0;
  const foot = game ? `<div class="quest-sum"><span>${icon('flame')}<span>${s.current ? `Serie <b>${s.current} ${s.current === 1 ? 'Tag' : 'Tage'}</b>${s.todayDone ? ' · heute ✓' : ''}` : 'Serie startet mit dem ersten vollen Tag'}</span></span>${s.best ? `<span>Rekord&nbsp;<b>${s.best}</b></span>` : ''}</div>` : '';
  return `<section class="card a-quests" aria-label="Tagesquests">
    <div class="card-h"><h2>${icon('star')}${game ? 'Tagesquests' : 'Heute erledigen'}</h2>${game ? `<span class="chip ok num">+${nf(todayXp)} XP heute</span>` : ''}</div>
    <div class="quests">${items}</div>${foot}
  </section>`;
};

/* ---------- Stundenplan des Tages ---------- */
V.dayItems = function (T, key) {
  const items = DF.tt.lessonsOn(T, key).map(l => ({ type: 'lesson', start: l.start, end: l.end, l }));
  for (const x of T.exams.filter(e => e.date === key && !e.allDay)) items.push({ type: 'exam', start: x.start, end: x.end, x });
  return items.sort((a, b) => a.start - b.start);
};
V.ttCard = function (ctx) {
  const head = label => `<div class="card-h"><h2>${icon('week')}Stundenplan</h2>${label}</div>`;
  if (!ctx.T) {
    return `<section class="card a-tt">${head('')}<div class="empty">${icon('week')}<b>Noch kein Stundenplan</b><span>Trage in den Einstellungen die Kalender-Adresse ein.</span><button type="button" class="btn small ghost" data-action="nav" data-view="settings">Zu den Einstellungen</button></div></section>`;
  }
  const focus = DF.glance.focusDay(ctx.T, ctx.now);
  const nextKey = (ctx.T.lessons.find(l => l.date > ctx.today && l.kind !== 'cancelled') || {}).date || null;
  const pick = ctx.ttPick && (ctx.ttPick === ctx.today || ctx.ttPick === nextKey) ? ctx.ttPick : focus.key;
  const opts = [[ctx.today, 'Heute']];
  if (nextKey) opts.push([nextKey, DF.glance.dayLabel(ctx.today, nextKey)]);
  const seg = `<div class="seg" role="group" aria-label="Tag wählen">${opts.map(([k, t]) => `<button type="button" data-action="tt-day" data-key="${k}" aria-pressed="${k === pick}">${esc(t)}</button>`).join('')}</div>`;
  const items = V.dayItems(ctx.T, pick);
  const allDay = ctx.T.exams.filter(e => e.date === pick && e.allDay);
  if (!items.length && !allDay.length) {
    return `<section class="card a-tt">${head(seg)}<div class="empty">${icon('coffee')}<b>Kein Unterricht</b><span>${esc(longDate(pick))}</span></div></section>`;
  }
  let prevEnd = null, freed = false;
  const rows = [];
  for (const x of allDay) rows.push(`<button type="button" class="lesson" data-action="exam" data-id="${esc(x.id)}"><div class="t"><b>ganzer</b>Tag</div><div style="min-width:0"><div class="s">${esc(x.subject)}</div><div class="m">${x.cancelled ? `<span class="st bad">${icon('x')}abgesagt</span>` : `<span class="st exam">${icon('exam')}${esc(x.kind || 'Arbeit')}</span>`}</div></div><span class="r"></span></button>`);
  for (const it of items) {
    const cancelled = it.type === 'lesson' ? it.l.kind === 'cancelled' : it.x.cancelled;
    if (!cancelled && prevEnd && it.start - prevEnd >= 10 * 60000) {
      const mins = (it.start - prevEnd) / 60000;
      rows.push(freed ? `<div class="brk free">${icon('coffee')}Frei · ${esc(duration(mins))}</div>` : `<div class="brk">Pause ${esc(duration(mins))}</div>`);
    }
    if (it.type === 'exam') {
      const x = it.x;
      rows.push(`<button type="button" class="lesson${x.cancelled ? ' cancelled' : ''}" data-action="exam" data-id="${esc(x.id)}"><div class="t"><b>${time(x.start)}</b>${time(x.end)}</div><div style="min-width:0"><div class="s">${esc(x.subject)}</div><div class="m">${x.cancelled ? `<span class="st bad">${icon('x')}abgesagt</span>` : `<span class="st exam">${icon('exam')}${esc(x.kind || 'Arbeit')}</span>`}${x.room ? `<span>${icon('pin')}${esc(x.room)}</span>` : ''}</div></div><span class="r"></span></button>`);
    } else {
      const l = it.l, now = ctx.now, live = l.start <= now && now < l.end && l.kind !== 'cancelled';
      const cls = ['lesson', l.kind !== 'normal' ? l.kind : '', live ? 'now' : '', l.end <= now ? 'past' : ''].filter(Boolean).join(' ');
      const right = live ? `noch ${Math.ceil((l.end - now) / 60000)} min` : '';
      rows.push(`<button type="button" class="${cls}" data-action="lesson" data-id="${esc(l.id)}"><div class="t"><b>${time(l.start)}</b>${time(l.end)}</div><div style="min-width:0"><div class="s">${esc(l.subject)}</div><div class="m">${lessonMeta(l)}</div></div><span class="r">${right}</span></button>`);
    }
    if (cancelled) freed = true;
    else { prevEnd = prevEnd && prevEnd > it.end ? prevEnd : it.end; freed = false; }
  }
  const act = DF.tt.lessonsOn(ctx.T, pick).filter(l => l.kind !== 'cancelled');
  const units = act.reduce((a, l) => a + DF.tt.units(l), 0);
  const end = act.length ? time(act.reduce((m, l) => (l.end > m ? l.end : m), act[0].end)) : '';
  return `<section class="card a-tt" aria-label="Stundenplan">${head(seg)}
    <div class="lessons">${rows.join('')}</div>
    <div class="card-f"><span>${units ? plural(units, 'Stunde', 'Stunden') + (end ? ' · Schluss ' + end : '') : 'Alles entfällt'}</span><button type="button" class="btn quiet small" data-action="goto-week" data-key="${pick}">Woche ${icon('right')}</button></div>
  </section>`;
};

/* ---------- Essen ---------- */
V.foodCard = function (ctx) {
  const head = extra => `<div class="card-h"><h2>${icon('leaf')}Essen heute</h2>${extra || ''}</div>`;
  if (!ctx.food) {
    return `<section class="card a-food">${head()}<div class="empty">${icon('leaf')}<b>FoodFlow ist noch leer</b><span>Übernimm deinen Plan aus der FoodFlow-Web-App (Einstellungen → Datensicherung → Exportieren) oder richte FoodFlow neu ein.</span>
      <div class="inline" style="justify-content:center"><button type="button" class="btn small" data-action="import-food">${icon('upload')}Sicherung importieren</button><button type="button" class="btn small ghost" data-action="nav" data-view="food">Neu einrichten</button></div></div></section>`;
  }
  const d = ctx.fday;
  const dayChip = d.training ? `<span class="chip train">${icon('sport')}Trainingstag</span>` : `<span class="chip">${icon('moon')}Ruhetag</span>`;
  if (d.excluded) return `<section class="card a-food">${head(dayChip)}<div class="empty">${icon('leaf')}<b>Heute ohne Plan</b><span>Dieser Tag ist in FoodFlow ausgenommen.</span></div></section>`;
  const rows = d.meals.map(m => {
    if (m.empty) {
      return `<div class="meal empty"><button type="button" class="tick" disabled aria-label="${esc(m.label)}: nicht geplant">${icon('check')}</button><span class="em" aria-hidden="true">·</span><button type="button" class="n" data-action="food-day" data-key="${ctx.today}"><small>${esc(m.label)}</small><span>Noch nicht geplant</span></button><span class="k"></span></div>`;
    }
    const kcal = m.kcal == null ? '? kcal' : nf(Math.round(m.kcal)) + ' kcal';
    return `<div class="meal${m.eaten ? ' done' : ''}">
      <button type="button" class="tick" data-action="eat" data-k="${m.k}" aria-pressed="${m.eaten}" aria-label="${esc(m.label)} ${m.eaten ? 'nicht mehr abhaken' : 'abhaken'}">${icon('check')}</button>
      <span class="em" aria-hidden="true">${esc(m.emoji)}</span>
      <button type="button" class="n" data-action="food-day" data-key="${ctx.today}" title="In FoodFlow öffnen"><small>${esc(m.label)}${m.portions && m.portions !== 1 ? ' · ' + nf(m.portions, m.portions % 1 ? 1 : 0) + ' Port.' : ''}${m.prep ? ' · vorgekocht' : ''}</small><span>${esc(m.name)}</span></button>
      <span class="k">${kcal}</span>
    </div>`;
  }).join('');
  const t = d.totals, goal = d.goals, approx = t.unknown || t.estimated ? '≈ ' : '';
  const sum = d.meals.some(m => !m.empty) ? `<div class="food-sum">
      <div class="metric"><div class="metric-top"><span>Kalorien</span><span><b>${approx}${nf(Math.round(t.eaten[0]))}</b> / ${nf(goal.kcal)} kcal</span></div>${meter(t.eaten[0], goal.kcal, { over: true, label: 'Kalorien' })}</div>
      <div class="metric"><div class="metric-top"><span>Eiweiß</span><span><b>${approx}${nf(Math.round(t.eaten[1]))}</b> / ${nf(goal.p)} g</span></div>${meter(t.eaten[1], goal.p, { label: 'Eiweiß' })}</div>
      <div class="macros"><span>Kohlenhydrate <b>${nf(Math.round(t.eaten[2]))}</b> / ${nf(goal.c)} g</span><span>Fett <b>${nf(Math.round(t.eaten[3]))}</b> / ${nf(goal.f)} g</span>${t.unknown ? '<span title="Für manche Zutaten fehlen Nährwerte">teils unbekannt</span>' : ''}</div>
    </div>` : '';
  const empty = !d.meals.length ? `<div class="empty">${icon('leaf')}<b>Nichts geplant</b><button type="button" class="btn small ghost" data-action="food-day" data-key="${ctx.today}">Tag planen</button></div>` : '';
  return `<section class="card a-food" aria-label="Essen heute">${head(dayChip)}<div class="meals">${rows}</div>${empty}${sum}
    <div class="card-f"><span>${t.meals ? `${t.done} von ${t.meals} abgehakt` : ''}</span><button type="button" class="btn quiet small" data-action="food-day" data-key="${ctx.today}">Plan ${icon('right')}</button></div></section>`;
};

/* ---------- Arbeiten ---------- */
V.examRow = function (x, ctx) {
  const days = DF.tt.daysBetween(ctx.today, x.date), d = DF.ui.parseKey(x.date);
  const when = x.allDay ? 'ganztägig' : time(x.start);
  const badge = x.cancelled ? chip('bad', 'abgesagt', 'x') : chip(days <= 2 ? 'chg' : 'exam', inDays(days), days <= 2 ? 'clock' : '');
  return `<button type="button" class="xrow${x.cancelled ? ' cancelled' : ''}" data-action="exam" data-id="${esc(x.id)}">
    <div class="date"><b>${d.getDate()}</b><small>${WD[DF.ui.wdOf(x.date)]}</small></div>
    <div style="min-width:0"><div class="es">${esc(x.subject)}</div><div class="ed">${esc([x.kind || 'Arbeit', when, x.room].filter(Boolean).join(' · '))}</div></div>
    ${badge}</button>`;
};
V.examsCard = function (ctx) {
  const head = extra => `<div class="card-h"><h2>${icon('exam')}Arbeiten</h2>${extra || ''}</div>`;
  if (!ctx.T) return `<section class="card a-exams">${head()}<div class="empty">${icon('exam')}<span>Arbeiten erscheinen hier, sobald der Stundenplan verbunden ist.</span></div></section>`;
  const limit = DF.tt.addDays(ctx.today, 60);
  const list = ctx.T.exams.filter(x => x.date >= ctx.today && x.date <= limit && (!x.cancelled || DF.tt.daysBetween(ctx.today, x.date) <= 14));
  if (!list.length) return `<section class="card a-exams">${head()}<div class="empty">${icon('check')}<b>Keine Arbeiten in Sicht</b><span>In den nächsten Wochen steht nichts an.</span></div></section>`;
  const open = list.filter(x => !x.cancelled).length;
  return `<section class="card a-exams" aria-label="Arbeiten">${head(open ? `<span class="count" title="${open} anstehend">${open}</span>` : '')}<div class="exams">${list.slice(0, 4).map(x => V.examRow(x, ctx)).join('')}</div>
    ${list.length > 4 ? `<div class="card-f"><span>und ${list.length - 4} weitere</span><button type="button" class="btn quiet small" data-action="nav" data-view="week">Alle ${icon('right')}</button></div>` : ''}</section>`;
};

/* ---------- Woche ---------- */
V.weekCard = function (ctx) {
  const T = ctx.T;
  const weekend = DF.tt.weekday(ctx.today) >= 5;
  const monday = DF.tt.addDays(DF.tt.mondayOf(ctx.today), weekend ? 7 : 0);
  const kw = isoWeek(monday);
  const title = weekend ? 'Nächste Woche' : 'Diese Woche';
  const head = `<div class="card-h"><h2>${icon('week')}${title}</h2><span class="muted" style="font-size:12.5px">KW ${kw} · ${esc(shortDate(monday))} – ${esc(shortDate(DF.tt.addDays(monday, 6)))}</span></div>`;
  if (!T) return `<section class="card a-week">${head}<div class="empty">${icon('week')}<span>Hier erscheint deine Woche mit Änderungen und Arbeiten.</span></div></section>`;
  const brk = DF.tt.breakAhead(T, ctx.now);
  const days = DF.tt.weekDays(T, monday).map((d, i) => {
    const isToday = d.key === ctx.today, we = i >= 5;
    const inBreak = brk && d.key >= brk.start && d.key <= brk.end;
    const units = d.units;
    const act = d.lessons.filter(l => l.kind !== 'cancelled');
    const doneUnits = act.filter(l => l.end <= ctx.now).reduce((a, l) => a + DF.tt.units(l), 0);
    const segs = units ? `<div class="segs" aria-hidden="true">${Array.from({ length: Math.min(units, 10) }, (_, j) => `<i class="${j < doneUnits ? 'on' : ''}"></i>`).join('')}</div>` : '';
    const marks = [];
    const ex = d.exams.filter(x => !x.cancelled).length;
    if (ex) marks.push(`<span class="mark exam" title="${ex} ${ex === 1 ? 'Arbeit' : 'Arbeiten'}">${icon('exam')}${ex > 1 ? ex : ''}</span>`);
    if (d.cancelled) marks.push(`<span class="mark bad" title="${d.cancelled} Entfall">${icon('x')}${d.cancelled > 1 ? d.cancelled : ''}</span>`);
    if (d.changed) marks.push(`<span class="mark chg" title="${d.changed} Änderung">${icon('swap')}${d.changed > 1 ? d.changed : ''}</span>`);
    const training = ctx.food && root.FF.isTraining(ctx.food.state, d.key);
    const label = units ? `${units} Std.` : inBreak && !we ? 'Ferien' : 'frei';
    const aria = `${DF.ui.WD_LONG[i]}, ${DF.ui.midDate(d.key)}: ${label}${ex ? ', ' + ex + ' Arbeit' : ''}${d.cancelled ? ', ' + d.cancelled + ' Entfall' : ''}${d.changed ? ', ' + d.changed + ' Änderung' : ''}${training ? ', Trainingstag' : ''}`;
    return `<button type="button" class="day${isToday ? ' today' : ''}${we ? ' weekend' : ''}${!units ? ' free' : ''}" data-action="goto-week" data-key="${d.key}" aria-label="${esc(aria)}">
      <span class="dn">${WD[i]}${training ? `<span title="Trainingstag">${icon('sport')}</span>` : ''}</span>
      <span class="dd">${DF.ui.parseKey(d.key).getDate()}</span>
      <span class="du">${label}</span>${segs}
      <span class="marks">${marks.join('')}</span>
    </button>`;
  }).join('');
  const prog = weekend
    ? (() => { const tot = DF.tt.weekDays(T, monday).reduce((a, d) => a + d.units, 0); return `<div class="metric"><div class="metric-top"><span>Nächste Woche</span><span><b>${tot}</b> Stunden geplant</span></div>${meter(0, Math.max(1, tot), { label: 'Schulwoche' })}</div>`; })()
    : (() => { const wp = DF.tt.weekProgress(T, ctx.now); return `<div class="metric"><div class="metric-top"><span>Schulwoche</span><span><b>${wp.done}</b> von ${wp.total} Stunden geschafft</span></div>${meter(wp.done, Math.max(1, wp.total), { label: 'Schulwoche' })}</div>`; })();
  let holiday = '';
  if (brk) {
    if (brk.start <= ctx.today) holiday = chip('ok', `Ferien bis ${shortDate(brk.end)}`, 'palm');
    else holiday = chip('ok', brk.schoolDaysLeft === 0 ? 'Ab morgen frei' : `Noch ${plural(brk.schoolDaysLeft, 'Schultag', 'Schultage')} bis zu den Ferien`, 'palm');
  }
  return `<section class="card a-week" aria-label="${title}">${head}<div class="days">${days}</div><div class="week-foot">${prog}${holiday}</div></section>`;
};
function isoWeek(key) {
  const d = DF.ui.parseKey(key);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const w1 = new Date(d.getFullYear(), 0, 4, 12);
  return 1 + Math.round(((d - w1) / 864e5 - 3 + ((w1.getDay() + 6) % 7)) / 7);
}
V.isoWeek = isoWeek;

V.today = function (ctx) {
  const name = ctx.df.profile.name;
  return `<div class="view-in">
    <div class="page-head"><div><h1>${esc(greeting(ctx.now))}${name ? ', ' + esc(name) : ''}</h1><div class="sub"><span>${esc(longDate(ctx.today))}</span>${V.feedStatus(ctx)}</div></div>${V.player(ctx)}</div>
    <div class="today-grid">${V.hero(ctx)}${V.quests(ctx)}${V.ttCard(ctx)}${V.foodCard(ctx)}${V.examsCard(ctx)}${V.weekCard(ctx)}</div>
  </div>`;
};
})(typeof window !== 'undefined' ? window : globalThis);
