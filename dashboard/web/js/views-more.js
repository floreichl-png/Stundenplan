/* DayFlow · Navigation, Erfolge, Einstellungen, Einstieg und der Kopf der Ernährungsansicht. */
(function (root) {
'use strict';
const DF = root.DF;
const { esc, icon, nf, meter, chip, shortDate, dotDate, plural, WD } = DF.ui;
const V = DF.views = DF.views || {};

/* ---------- Seitenleiste ---------- */
const NAV = [['today', 'Heute', 'today', '1'], ['week', 'Stundenplan', 'week', '2'], ['food', 'Ernährung', 'leaf', '3'], ['body', 'Körper', 'body', '4'], ['progress', 'Erfolge', 'trophy', '5']];
/** Tastenkürzel, wie es auf dem Gerät heißt. */
V.key = (ctx, key) => (ctx.windows ? 'Strg+' : '⌘') + key;
V.nav = function (ctx) {
  return NAV.filter(n => n[0] !== 'progress' || ctx.game).map(([id, label, ic, key]) =>
    `<button type="button" data-action="nav" data-view="${id}" class="${ctx.view === id ? 'active' : ''}"${ctx.view === id ? ' aria-current="page"' : ''}>${icon(ic)}<span>${label}</span>${ctx.native ? `<kbd>${V.key(ctx, key)}</kbd>` : ''}</button>`).join('');
};
V.sideFoot = function (ctx) {
  const g = ctx.g, lv = g.level, s = g.streak;
  const level = ctx.game ? `<button type="button" class="lvl" data-action="nav" data-view="progress" aria-label="${esc(`Level ${lv.level}, ${lv.name}, ${g.xp} XP`)}">
      <div class="lvl-top"><span class="lv">${lv.level}</span><div style="min-width:0"><b>${esc(lv.name)}</b><small>${nf(g.xp)} XP · noch ${nf(lv.to - g.xp)}</small></div></div>
      ${meter(g.xp - lv.from, lv.to - lv.from, { thin: true, label: 'Fortschritt zum nächsten Level' })}
      <div class="lvl-row"><span>${icon('flame')}Serie <b>${s.current}</b></span><span>Rekord <b>${s.best}</b></span></div>
    </button>` : '';
  return `${level}<button type="button" class="side-link${ctx.view === 'settings' ? ' active' : ''}" data-action="nav" data-view="settings">${icon('gear')}<span>Einstellungen</span>${ctx.native ? '<kbd style="margin-left:auto;font:500 11px/1 -apple-system,system-ui,sans-serif;opacity:.65">' + V.key(ctx, ',') + '</kbd>' : ''}</button>`;
};

/* ---------- Erfolge ---------- */
const BADGE_ICON = { check: 'check', circle: 'ring', flame: 'flame', flame2: 'flame', bolt: 'bolt', sunrise: 'sunrise', book: 'book', calendar: 'week', coffee: 'coffee', flag: 'flag', crown: 'crown' };
function heatLevel(xp) { return xp >= 90 ? 4 : xp >= 60 ? 3 : xp >= 30 ? 2 : xp > 0 ? 1 : 0; }
V.heatmap = function (ctx, weeks = 26) {
  const g = ctx.g, lastMon = DF.tt.mondayOf(ctx.today), firstMon = DF.tt.addDays(lastMon, -7 * (weeks - 1));
  let cols = '', prevMonth = '';
  for (let w = 0; w < weeks; w++) {
    const mon = DF.tt.addDays(firstMon, w * 7), month = mon.slice(0, 7);
    const label = month !== prevMonth ? DF.ui.MON[Number(mon.slice(5, 7)) - 1].slice(0, 3) : '';
    prevMonth = month;
    let cells = '';
    for (let i = 0; i < 7; i++) {
      const key = DF.tt.addDays(mon, i);
      if (key > ctx.today) { cells += '<i class="cell future" aria-hidden="true"></i>'; continue; }
      const d = g.days[key], xp = d ? d.xp : 0, lv = heatLevel(xp);
      const detail = d && d.meals ? `${d.done}/${d.meals} Mahlzeiten` : 'keine Mahlzeiten abgehakt';
      const text = `${WD[i]}, ${dotDate(key)}: ${xp} XP · ${detail}${d && d.allDone ? ' · Tagesziel ✓' : ''}`;
      cells += `<i class="cell${lv ? ' l' + lv : ''}${key === ctx.today ? ' today' : ''}" role="img" aria-label="${esc(text)}" data-tip="${esc(`<b>${WD[i]}, ${dotDate(key)}</b>${xp} XP · ${detail}${d && d.allDone ? ' · Tagesziel ✓' : ''}`)}"></i>`;
    }
    cols += `<div class="heat-col"><span class="mo">${label}</span>${cells}</div>`;
  }
  const active = Object.keys(g.days).filter(k => k >= firstMon && g.days[k].xp > 0).length;
  return `<div class="heat-wrap"><div class="heat-days"><span>Mo</span><span></span><span>Mi</span><span></span><span>Fr</span><span></span><span>So</span></div><div class="heat-cols">${cols}</div></div>
    <div class="heat-legend"><span>weniger</span><i class="cell"></i><i class="cell l1"></i><i class="cell l2"></i><i class="cell l3"></i><i class="cell l4"></i><span>mehr</span><span style="margin-left:auto">${plural(active, 'aktiver Tag', 'aktive Tage')} in ${weeks} Wochen</span></div>`;
};
V.progress = function (ctx) {
  const g = ctx.g, lv = g.level, s = g.streak, XP = DF.game.XP;
  const earned = g.badges.filter(b => b.earned).sort((a, b) => (a.earned < b.earned ? 1 : -1));
  const days14 = Object.keys(g.days).filter(k => k > DF.tt.addDays(ctx.today, -14));
  const avg = days14.length ? Math.round(days14.reduce((a, k) => a + g.days[k].xp, 0) / 14) : 0;
  const nextName = DF.game.levelFor(lv.to).name;
  const kpis = `<div class="kpis">
    <section class="card kpi"><div class="kpi-lv"><span class="lv">${lv.level}</span><div style="flex:1;min-width:0"><div class="label">Level ${lv.level}</div><div class="big" style="font-size:30px;margin:4px 0 2px">${esc(lv.name)}</div><div class="note">${nf(g.xp - lv.from)} von ${nf(lv.to - lv.from)} XP · noch ${nf(lv.to - g.xp)} bis „${esc(nextName)}“</div>${meter(g.xp - lv.from, lv.to - lv.from, { label: 'Fortschritt zum nächsten Level' })}</div></div></section>
    <section class="card kpi"><div class="label">Serie</div><div class="big">${s.current}<small>${s.current === 1 ? 'Tag' : 'Tage'}</small></div><div class="note">Rekord ${s.best} · ${s.todayDone ? 'heute geschafft ✓' : 'heute noch offen'}</div></section>
    <section class="card kpi"><div class="label">XP gesamt</div><div class="big">${nf(g.xp)}</div><div class="note">+${nf(g.today ? g.today.xp : 0)} heute · Ø ${nf(avg)} pro Tag</div></section>
    <section class="card kpi"><div class="label">Abzeichen</div><div class="big">${earned.length}<small>von ${g.badges.length}</small></div><div class="note">${earned.length ? `Zuletzt: ${esc(earned[0].title)} (${dotDate(earned[0].earned)})` : 'Das erste kommt mit dem ersten Haken.'}</div></section>
  </div>`;
  const rules = [
    ['Mahlzeit abgehakt', XP.meal], ['Alle geplanten Mahlzeiten eines Tages', XP.allDone], ['Eiweißziel erreicht', XP.protein],
    ['Für eine Arbeit gelernt (bis 7 Tage vorher)', XP.study], ['Morgen fertig geplant', XP.plan], ['Reingeschaut', XP.checkin]
  ].map(([t, x]) => `<div class="rule"><span>${esc(t)}</span><b>+${x} XP</b></div>`).join('');
  const badges = g.badges.map(b => `<div class="badge${b.earned ? '' : ' locked'}"><span class="bi">${icon(b.earned ? BADGE_ICON[b.icon] || 'star' : 'lock')}</span><b>${esc(b.title)}</b><small>${esc(b.desc)}</small>${b.earned ? `<span class="when">${icon('check')} ${esc(shortDate(b.earned))}</span>` : ''}</div>`).join('');
  return `<div class="view-in">
    <div class="page-head"><div><h1>Erfolge</h1><div class="sub">Alles wird aus deinen Daten berechnet – nimmst du einen Haken zurück, zählen auch die Punkte nicht mehr.</div></div></div>
    ${kpis}
    <div class="prog-grid">
      <section class="card"><div class="card-h"><h2>${icon('week')}XP der letzten 6 Monate</h2></div>${V.heatmap(ctx)}</section>
      <section class="card"><div class="card-h"><h2>${icon('star')}So sammelst du XP</h2></div><div class="rules">${rules}</div>
        <p class="note" style="margin:12px 0 0">Level-Schwellen: 100, 300, 600, 1.000 XP … (jedes Level braucht 100 XP mehr als das vorige). Eine Serie zählt Tage, an denen alle geplanten Mahlzeiten abgehakt sind.</p></section>
    </div>
    <section class="card" style="margin-top:16px"><div class="card-h"><h2>${icon('trophy')}Abzeichen</h2><span class="muted" style="font-size:12.5px">${earned.length} von ${g.badges.length}</span></div><div class="badges">${badges}</div></section>
  </div>`;
};
V.levelUp = function (lv) {
  return `<div class="levelup"><div class="lv">${lv.level}</div><h2>Level ${lv.level} erreicht</h2><p class="sub">${esc(lv.name)} – stark, bleib dran!</p><div class="modal-actions" style="justify-content:center"><button type="button" class="btn" data-action="close" autofocus>Weiter</button></div></div>`;
};

/* ---------- Einstellungen ---------- */
const sw = (key, on, label) => `<button type="button" class="switch" role="switch" aria-checked="${!!on}" data-action="toggle" data-key="${key}" aria-label="${esc(label)}"></button>`;
const SKINS = [['original', 'Original', 'linear-gradient(135deg,#d0ef91,#87bada)'], ['coast', 'Küste', 'linear-gradient(135deg,#8fdbeb,#f0c987)'], ['berry', 'Beere', 'linear-gradient(135deg,#f0accb,#a9c7f0)']];
V.settings = function (ctx) {
  const df = ctx.df, f = ctx.feed, T = ctx.T;
  let feedNote = '';
  if (f.mode === 'demo') feedNote = '<p class="note ok">Es werden Beispieldaten angezeigt. Trage deine Adresse ein, um den echten Stundenplan zu laden.</p>';
  else if (f.mode === 'live' && f.status === 'error') feedNote = `<p class="note err">Laden fehlgeschlagen: ${esc(f.error)}</p>`;
  else if (f.mode === 'live' && T) feedNote = `<p class="note ok">${f.status === 'stale' ? 'Offline – zuletzt geladen' : 'Geladen'} ${f.updated ? esc(V.stamp(f.updated, ctx)) : ''} · ${plural(T.lessons.length, 'Stunde', 'Stunden')}, ${plural(T.exams.length, 'Arbeit', 'Arbeiten')}${T.last ? ` bis ${dotDate(T.last)}${T.last.slice(0, 4)}` : ''}</p>`;
  const food = ctx.food;
  const foodInfo = food
    ? `<p class="note ok">FoodFlow ist eingerichtet${df.foodDemo ? ' (Beispielplan)' : ''} · ${plural(Object.keys(food.state.days).length, 'Tag', 'Tage')} geplant · ${plural(food.catalog.length, 'Rezept', 'Rezepte')}</p>`
    : '<p class="note">FoodFlow ist noch nicht eingerichtet.</p>';
  const device = ctx.windows ? 'PC' : 'Mac';
  const shell = ctx.native ? `<section class="card"><div class="card-h"><h2>${icon('today')}${ctx.windows ? 'Windows' : 'Mac'}</h2></div>
      <div class="set-row"><div class="lbl">${ctx.windows ? '<b>Symbol im Infobereich</b><small>Unten rechts neben der Uhr: Maus darauf zeigt die nächste Stunde. DayFlow läuft dort weiter, wenn du das Fenster schließt. Ohne Symbol beendet Schließen die App, dann kommen auch keine Erinnerungen.</small>' : '<b>Nächste Stunde in der Menüleiste</b><small>Zeigt oben rechts, was als Nächstes ansteht.</small>'}</div>${sw('menubar', df.prefs.menubar, ctx.windows ? 'Infobereich' : 'Menüleiste')}</div>
      <div class="set-row"><div class="lbl"><b>Erinnerungen</b><small>Mitteilung vor der ersten Stunde, nach Pausen und bei Änderungen (Raum, Vertretung).</small></div><div class="inline">${df.prefs.remind ? `<select class="field" data-field="remindMin" aria-label="Minuten vorher">${[5, 10, 15].map(m => `<option value="${m}"${df.prefs.remindMin === m ? ' selected' : ''}>${m} min vorher</option>`).join('')}</select>` : ''}${sw('remind', df.prefs.remind, 'Erinnerungen')}</div></div>
    </section>` : '';
  return `<div class="view-in"><div class="page-head"><div><h1>Einstellungen</h1><div class="sub">Alles bleibt auf diesem ${device}. Es gibt kein Konto und keine Cloud.</div></div></div>
  <div class="settings">
    <section class="card"><div class="card-h"><h2>${icon('week')}Stundenplan</h2>${V.feedStatus(ctx)}</div>
      <div class="set-row stack"><div class="lbl"><b>Kalender-Adresse</b><small>Die Adresse des Stundenplan-Kalenders (beginnt mit <code>webcal://</code> oder <code>https://</code>). ${ctx.windows ? 'Am Mac in' : 'In'} Apple Kalender: Rechtsklick auf „Stundenplan“ → Informationen → Adresse kopieren. Sie wird nur auf diesem ${device} gespeichert.</small></div>
        <div class="inline"><input class="field" id="feedUrl" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="webcal://…/Stundenplan/….ics" value="${esc(df.timetable.url)}"><button type="button" class="btn" data-action="feed-save">${icon('refresh')}Speichern &amp; laden</button></div>
        <details class="more"${df.timetable.examsUrl ? ' open' : ''}><summary>Adresse für Arbeiten (wird sonst automatisch abgeleitet)</summary><input class="field" id="examsUrl" type="url" autocomplete="off" spellcheck="false" placeholder="${esc(df.timetable.url ? DF.ics.examsUrl(df.timetable.url) : '…-arbeiten.ics')}" value="${esc(df.timetable.examsUrl)}"></details>
        ${feedNote}</div>
      <div class="set-row"><div class="lbl"><b>Beispieldaten</b><small>Ein erfundener Stundenplan zum Ausprobieren.</small></div>${sw('demo', df.timetable.demo, 'Beispieldaten')}</div>
    </section>
    <section class="card"><div class="card-h"><h2>${icon('leaf')}Ernährung (FoodFlow)</h2></div>
      <div class="set-row stack"><div class="lbl"><b>Daten aus der FoodFlow-Web-App übernehmen</b><small>In FoodFlow im Browser: Einstellungen → Datensicherung → Exportieren. Die Datei hier importieren.</small></div>${foodInfo}
        <div class="inline"><button type="button" class="btn" data-action="import-food">${icon('upload')}FoodFlow-Sicherung importieren</button><button type="button" class="btn ghost" data-action="food-tab" data-v="settings">FoodFlow-Einstellungen</button>${df.foodDemo && food ? '<button type="button" class="btn danger" data-action="food-demo-off">Beispielplan entfernen</button>' : ''}</div></div>
    </section>
    <section class="card"><div class="card-h"><h2>${icon('sparkle')}Darstellung</h2></div>
      <div class="set-row"><div class="lbl"><b>Farbschema</b><small>Gilt für DayFlow und FoodFlow.</small></div><div class="swatches" role="group" aria-label="Farbschema">${SKINS.map(([v, t, bg]) => `<button type="button" class="swatch" data-action="skin" data-v="${v}" aria-pressed="${ctx.theme.skin === v}" title="${t}" aria-label="${t}"><i style="background:${bg}"></i></button>`).join('')}</div></div>
      <div class="set-row"><div class="lbl"><b>Erscheinungsbild</b></div><div class="seg" role="group" aria-label="Erscheinungsbild">${[['dark', 'Dunkel'], ['light', 'Hell']].map(([v, t]) => `<button type="button" data-action="mode" data-v="${v}" aria-pressed="${ctx.theme.mode === v}">${t}</button>`).join('')}</div></div>
    </section>
    <section class="card"><div class="card-h"><h2>${icon('person')}Profil &amp; Spiel</h2></div>
      <div class="set-row"><div class="lbl"><b>Name</b><small>Für die Begrüßung.</small></div><input class="field" data-field="name" style="width:220px" maxlength="40" placeholder="optional" value="${esc(df.profile.name)}" aria-label="Name"></div>
      <div class="set-row"><div class="lbl"><b>Spielelemente</b><small>XP, Level, Serie und Abzeichen. Ausgeschaltet bleiben die Tagesaufgaben ohne Punkte.</small></div>${sw('game', df.prefs.game, 'Spielelemente')}</div>
    </section>
    ${shell}
    <section class="card"><div class="card-h"><h2>${icon('folder')}Daten &amp; Sicherung</h2></div>
      <div class="set-row"><div class="lbl"><b>Alles sichern</b><small>DayFlow und FoodFlow in einer Datei.${ctx.native ? ' Zusätzlich legt DayFlow nach jeder Änderung automatisch eine Sicherung an.' : ''}</small></div><div class="inline"><button type="button" class="btn ghost" data-action="export-all">${icon('download')}Exportieren</button>${ctx.native ? `<button type="button" class="btn ghost" data-action="reveal-backups">${icon('folder')}Ordner</button>` : ''}</div></div>
      <div class="set-row"><div class="lbl"><b>Sicherung wiederherstellen</b><small>DayFlow- oder FoodFlow-Sicherung. Vorhandene Daten werden ersetzt.</small></div><button type="button" class="btn ghost" data-action="import-all">${icon('upload')}Importieren</button></div>
      <div class="set-row"><div class="lbl"><b>Einführung</b><small>Den Einstieg noch einmal durchgehen.</small></div><button type="button" class="btn ghost" data-action="onboarding">Starten</button></div>
    </section>
    <p class="note" style="text-align:center">DayFlow ${esc(ctx.version)} · FoodFlow ${esc(ctx.foodflowVersion)} · Stundenplan aus WebUntis über den eigenen Kalender-Feed</p>
  </div></div>`;
};

/* ---------- Einstieg ---------- */
V.onboarding = function (ctx, step) {
  const dots = `<div class="steps" aria-label="Schritt ${step} von 3">${[1, 2, 3].map(i => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>`;
  if (step === 1) {
    return `${dots}<div class="onb-hero" style="margin-top:22px"><svg aria-hidden="true"><use href="#i-logo"/></svg><div><h2 style="margin:0">Willkommen bei DayFlow</h2><p class="lead" style="margin:4px 0 0">Stundenplan und Essensplan auf einen Blick.</p></div></div>
      <p class="lead" style="margin-top:18px">Morgens einmal reinschauen: welche Stunde als Nächstes kommt, was ausfällt, welche Arbeit ansteht und was es zu essen gibt. Für abgehakte Mahlzeiten und gute Vorbereitung gibt es XP, Level und Abzeichen.</p>
      <label class="lbl" for="onbName"><b>Wie heißt du?</b><small>Optional, nur für die Begrüßung.</small></label>
      <input class="field" id="onbName" maxlength="40" style="margin-top:8px" value="${esc(ctx.df.profile.name)}" placeholder="Name" autofocus>
      ${ctx.windows ? `<div class="choices" style="margin-top:14px"><button type="button" class="choice" data-action="import-all"><span class="qi">${icon('upload')}</span><span><b>Du hast DayFlow schon auf dem Mac?</b><small>Dort: Einstellungen → Alles sichern → Exportieren. Die Datei hier öffnen, dann ist alles da.</small></span></button></div>` : ''}
      <div class="modal-actions"><button type="button" class="btn" data-action="onb-next" data-step="1">Weiter ${icon('right')}</button></div>`;
  }
  if (step === 2) {
    return `${dots}<h2>Stundenplan verbinden</h2>
      <p class="lead">DayFlow liest den Kalender, den dein Stundenplan-Skript stündlich aus WebUntis erzeugt – Entfall, Raumänderungen, Vertretungen und Arbeiten inklusive. Zugangsdaten braucht DayFlow nicht.</p>
      <label class="lbl" for="onbUrl"><b>Kalender-Adresse</b><small>${ctx.windows ? 'Am Mac: ' : ''}Apple Kalender → Rechtsklick auf „Stundenplan“ → Informationen → Adresse kopieren.</small></label>
      <div class="inline" style="margin-top:8px"><input class="field" id="onbUrl" type="url" autocomplete="off" spellcheck="false" placeholder="webcal://…/Stundenplan/….ics" value="${esc(ctx.df.timetable.url)}"><button type="button" class="btn" data-action="onb-feed">Verbinden</button></div>
      <p class="note" id="onbFeedNote" style="min-height:18px"></p>
      <div class="choices"><button type="button" class="choice" data-action="onb-demo"><span class="qi">${icon('sparkle')}</span><span><b>Erst mal mit Beispieldaten</b><small>Ein erfundener Stundenplan – jederzeit in den Einstellungen änderbar.</small></span></button></div>
      <div class="modal-actions"><button type="button" class="btn quiet" data-action="onb-next" data-step="2">Später</button></div>`;
  }
  const has = !!ctx.food;
  return `${dots}<h2>Essensplan (FoodFlow)</h2>
    <p class="lead">FoodFlow steckt komplett in DayFlow: Plan, Rezepte, Entdecken, Einkaufsliste. Deine Mahlzeiten kannst du direkt auf der Startseite abhaken.</p>
    ${has ? `<p class="note ok">FoodFlow ist eingerichtet – du kannst loslegen.</p>` : `<div class="choices">
      <button type="button" class="choice" data-action="import-food"><span class="qi">${icon('upload')}</span><span><b>Sicherung aus der FoodFlow-Web-App importieren</b><small>In FoodFlow im Browser: Einstellungen → Datensicherung → Exportieren.</small></span></button>
      <button type="button" class="choice" data-action="onb-food-new"><span class="qi">${icon('leaf')}</span><span><b>Neu einrichten</b><small>Zutaten bewerten, Ziele festlegen – FoodFlow führt dich durch.</small></span></button>
      <button type="button" class="choice" data-action="food-demo-on"><span class="qi">${icon('sparkle')}</span><span><b>Mit Beispielplan ausprobieren</b><small>Lässt sich später in den Einstellungen wieder entfernen.</small></span></button>
    </div>`}
    <div class="modal-actions"><button type="button" class="btn" data-action="onb-done">${has ? 'Los geht’s' : 'Später'}</button></div>`;
};

/* ---------- Ernährung: Kopf mit FoodFlow-Reitern ---------- */
const FOOD_TABS = [['plan', 'Plan'], ['recipes', 'Rezepte'], ['discover', 'Entdecken'], ['shopping', 'Einkauf'], ['settings', 'Einstellungen']];
V.foodHead = function (ctx) {
  return `<h1>${icon('leaf')}Ernährung <small>FoodFlow ${esc(ctx.foodflowVersion)}</small></h1>
    <div class="seg" role="group" aria-label="FoodFlow-Bereiche">${FOOD_TABS.map(([v, t]) => `<button type="button" data-action="food-tab" data-v="${v}" aria-pressed="${ctx.foodTab === v}">${t}</button>`).join('')}</div>`;
};
})(typeof window !== 'undefined' ? window : globalThis);
