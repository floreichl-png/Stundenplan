// DayFlow-Kerntests. Aufruf im Repository-Stamm: `node dashboard/tests/run.cjs`
// Prüft Kalender-Lesen, Stundenplan-Logik, FoodFlow-Anbindung und Gamification ohne Browser.
'use strict';
process.env.TZ = 'Europe/Berlin'; // die App läuft in deutscher Zeit; Tests sollen überall gleich rechnen
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const WEB = path.join(__dirname, '..', 'web');
const FIX = path.join(__dirname, 'fixtures');
const FF = require(path.join(WEB, 'foodflow', 'core.js'));
require(path.join(WEB, 'foodflow', 'scan.js'));
require(path.join(WEB, 'foodflow', 'discover.js'));
const ics = require(path.join(WEB, 'js', 'ics.js'));
const tt = require(path.join(WEB, 'js', 'timetable.js'));
const food = require(path.join(WEB, 'js', 'food.js'));
const game = require(path.join(WEB, 'js', 'game.js'));
const store = require(path.join(WEB, 'js', 'store.js'));
const demo = require(path.join(WEB, 'js', 'demo.js'));

const tests = [];
const only = process.argv[2] || '';
function test(name, fn) { tests.push({ name, fn }); }
function ok(cond, msg) { if (!cond) throw new Error(msg || 'Bedingung nicht erfüllt'); }
function eq(a, b, msg) {
  const ja = JSON.stringify(a), jb = JSON.stringify(b);
  if (ja !== jb) throw new Error((msg ? msg + ': ' : '') + 'erwartet ' + jb + ', erhalten ' + ja);
}
function near(a, b, eps, msg) { if (!(Math.abs(a - b) <= eps)) throw new Error((msg ? msg + ': ' : '') + `erwartet ≈${b}, erhalten ${a}`); }
const read = f => fs.readFileSync(path.join(FIX, f), 'utf8');
const at = (y, mo, d, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi); // lokale (deutsche) Zeit
function memStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m };
}

const SAMPLE = ics.parse(read('sample.ics'));
const EXAMS = ics.parse(read('sample-arbeiten.ics'));
const T = tt.build(SAMPLE, EXAMS);

/* ---------------- Kalenderdatei ---------------- */
test('ics: Feed aus untis_ical.py wird gelesen', () => {
  eq(SAMPLE.valid, true, 'gültig');
  eq(SAMPLE.name, 'Stundenplan', 'Kalendername');
  eq(SAMPLE.events.length, 12, 'Anzahl Termine');
  const e = SAMPLE.events[0];
  eq(e.summary, 'Mathe'); eq(e.location, 'R204'); eq(e.description, 'Lehrkraft: Müller');
  eq(e.status, 'CONFIRMED'); eq(e.allDay, false);
  eq(e.start.toISOString(), '2026-12-14T06:45:00.000Z', 'Beginn MEZ');
  eq(e.end.toISOString(), '2026-12-14T08:15:00.000Z', 'Ende MEZ (Doppelstunde)');
});
test('ics: Sommerzeit wird richtig umgerechnet', () => {
  const e = SAMPLE.events.find(x => x.start.getFullYear() === 2027);
  eq(e.start.toISOString(), '2027-06-14T06:00:00.000Z', 'MESZ +2 h');
  eq(ics.zonedToDate(2026, 3, 29, 3, 30, 0, 'Europe/Berlin').toISOString(), '2026-03-29T01:30:00.000Z', 'Umstellungstag');
});
test('ics: Escapes und Zeilenumbrüche im Text', () => {
  const d = SAMPLE.events.find(x => x.summary === 'Änderung: Deutsch');
  eq(d.description, 'Lehrkraft: Schmidt\nRaumänderung: A12 → B07');
  const x = EXAMS.events.find(e => e.summary === '📝 Arbeit: Mathe');
  eq(x.description, 'Klassenarbeit\nAnalysis, Kapitel 3\nLehrkraft: Müller', 'VALARM überschreibt die Beschreibung nicht');
});
test('ics: ganztägige Termine', () => {
  const x = EXAMS.events.find(e => e.summary === '📝 Arbeit: Englisch');
  eq(x.allDay, true);
  eq([x.start.getFullYear(), x.start.getMonth() + 1, x.start.getDate(), x.start.getHours()], [2027, 1, 12, 0]);
  eq([x.end.getMonth() + 1, x.end.getDate()], [1, 13]);
});
test('ics: gefaltete Zeilen, LF und UTC', () => {
  const text = 'BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:1\nDTSTART:20261214T064500Z\nDTEND:20261214T073000Z\nSUMMARY:Lan\n gerTitel mit \\, Komma\nDESCRIPTION:a\\nb\\;c\\\\d\nEND:VEVENT\nEND:VCALENDAR\n';
  const e = ics.parse(text).events[0];
  eq(e.summary, 'LangerTitel mit , Komma');
  eq(e.description, 'a\nb;c\\d');
  eq(e.start.toISOString(), '2026-12-14T06:45:00.000Z');
});
test('ics: keine Kalenderdatei', () => {
  eq(ics.parse('').valid, false);
  eq(ics.parse('<html><body>404</body></html>').events, []);
  eq(ics.parse(null).events, []);
});
test('ics: webcal-Adresse wird zu https', () => {
  eq(ics.toHttps('webcal://floreichl-png.github.io/Stundenplan/x.ics'), 'https://floreichl-png.github.io/Stundenplan/x.ics');
  eq(ics.toHttps('  https://a.example/b.ics \n'), 'https://a.example/b.ics');
  eq(ics.toHttps('Webcals://a.example/b.ics'), 'https://a.example/b.ics');
  eq(ics.examsUrl('https://a.example/St/abc.ics'), 'https://a.example/St/abc-arbeiten.ics');
  eq(ics.examsUrl('https://a.example/St/abc-arbeiten.ics'), '', 'schon die Arbeiten-Adresse');
});

/* ---------------- Stundenplan ---------------- */
test('tt: Stunden eines Tages mit Art', () => {
  const mon = tt.lessonsOn(T, '2026-12-14');
  eq(mon.map(l => l.subject), ['Mathe', 'Englisch', 'Deutsch', '😡 Spanisch GRR 😡']);
  eq(mon.map(l => l.kind), ['normal', 'cancelled', 'changed', 'normal']);
  eq(mon[0].teacher, 'Müller'); eq(mon[0].room, 'R204');
  eq(mon[2].room, 'B07'); eq(mon[2].changes, ['Raumänderung: A12 → B07']);
  eq(tt.units(mon[0]), 2, 'Doppelstunde'); eq(tt.units(mon[3]), 1);
  eq(tt.totalUnits(mon), 4, 'Summe ohne Entfall'); eq(tt.totalUnits([]), 0);
});
test('tt: Vertretung, Hinweise und Info', () => {
  const sport = tt.lessonsOn(T, '2026-12-15').find(l => l.subject === 'Sport');
  eq(sport.kind, 'changed'); eq(sport.teacher, 'Wolf');
  eq(sport.changes, ['Vertretung für: Lang']); eq(sport.info, ['Hinweis: Treffpunkt Halle 2']);
  const gesch = tt.lessonsOn(T, '2026-12-16').find(l => l.subject === 'Geschichte');
  eq(gesch.kind, 'normal'); eq(gesch.info, ['Info: Referate']);
  eq(tt.lessonsOn(T, '2026-12-18')[0].kind, 'changed', 'irregular → Änderung');
});
test('tt: Arbeiten', () => {
  eq(T.exams.length, 3);
  const m = T.exams.find(x => x.subject === 'Mathe');
  eq([m.date, m.kind, m.room, m.cancelled, m.allDay], ['2026-12-17', 'Klassenarbeit', 'R204', false, false]);
  eq(m.notes, ['Analysis, Kapitel 3']); eq(m.teacher, 'Müller');
  const c = T.exams.find(x => x.subject === 'Chemie');
  eq([c.cancelled, c.kind], [true, 'Klausur']);
  const e = T.exams.find(x => x.subject === 'Englisch');
  eq([e.date, e.allDay, e.kind], ['2027-01-12', true, 'Test']);
  eq(tt.upcomingExams(T, at(2026, 12, 12, 9)).map(x => [x.subject, x.days]), [['Mathe', 5], ['Englisch', 31]]);
});
test('tt: jetzt in der Stunde', () => {
  const n = tt.nowNext(T, at(2026, 12, 14, 8, 0));
  eq(n.state, 'during'); eq(n.current.subject, 'Mathe');
  near(n.progress, 15 / 90, 0.001); eq(n.minutesLeft, 75);
  eq(n.next.subject, 'Deutsch', 'Entfall wird übersprungen');
});
test('tt: Pause, vor und nach der Schule', () => {
  const p = tt.nowNext(T, at(2026, 12, 14, 9, 20));
  eq([p.state, p.next.subject, p.minutesUntil], ['break', 'Deutsch', 60]);
  const b = tt.nowNext(T, at(2026, 12, 14, 7, 0));
  eq([b.state, b.next.subject, b.minutesUntil], ['before', 'Mathe', 45]);
  const a = tt.nowNext(T, at(2026, 12, 14, 13, 0));
  eq([a.state, a.nextDay.key, a.nextDay.first.subject, a.nextDay.count], ['after', '2026-12-15', 'Physik', 3], 'Stunden wie in der Wochenübersicht');
});
test('tt: freier Tag zeigt den nächsten Schultag', () => {
  const f = tt.nowNext(T, at(2026, 12, 19, 10, 0));
  eq([f.state, f.nextDay.key, f.nextDay.first.subject], ['free', '2027-06-14', 'Mathe']);
});
test('tt: Woche und Wochenfortschritt', () => {
  const w = tt.weekDays(T, '2026-12-14');
  eq(w.length, 7);
  eq(w.map(d => d.units), [4, 3, 2, 1, 2, 0, 0]);
  eq([w[0].cancelled, w[0].changed], [1, 1]);
  eq(w[3].exams.map(x => x.subject), ['Mathe']);
  eq(tt.weekProgress(T, at(2026, 12, 16, 8, 40)), { done: 8, total: 12, left: 4 });
});
test('tt: Ferien werden erkannt, das Feed-Ende nicht', () => {
  const evs = [];
  const add = (y, m, d) => evs.push({ uid: `${y}${m}${d}`, start: at(y, m, d, 8, 0), end: at(y, m, d, 9, 30), allDay: false, summary: 'Mathe', location: 'R1', description: '', status: 'CONFIRMED' });
  for (const d of [14, 15, 16, 17, 18, 21, 22]) add(2026, 12, d);
  for (const d of [11, 12, 13, 14, 15]) add(2027, 1, d);
  const T2 = tt.build({ valid: true, name: 'x', events: evs }, null);
  eq(tt.breakAhead(T2, at(2026, 12, 16, 8, 30)), { start: '2026-12-23', end: '2027-01-10', days: 19, schoolDaysLeft: 5 });
  eq(tt.breakAhead(T2, at(2027, 1, 11, 7, 0)), null, 'nach den Ferien bis Feed-Ende keine Ferien');
  eq(tt.breakAhead(tt.build(null, null), at(2026, 12, 16)), null, 'ohne Daten');
});
test('tt: Datumshilfen', () => {
  eq(tt.dateKey(at(2026, 12, 31, 23, 59)), '2026-12-31');
  eq(tt.mondayOf('2026-12-20'), '2026-12-14');
  eq(tt.addDays('2026-12-31', 1), '2027-01-01');
  eq(tt.addDays('2026-03-29', 1), '2026-03-30');
});

/* ---------------- FoodFlow-Anbindung ---------------- */
const PORRIDGE = { id: 'own-porridge', name: 'Porridge', type: 'b', minutes: 10, emoji: '🥣', steps: '', labels: [], tags: '', manual: [null, null, null, null],
  items: [{ id: 'i0', amount: 80, unit: 'g', g: 80 }, { id: 'i1', amount: 250, unit: 'g', g: 250 }, { id: 'i2', amount: 120, unit: 'g', g: 120 }] };
function foodState(today = '2026-12-14') {
  const s = FF.initial();
  for (const i of s.ingredients) i.status = 'like';
  s.onboarded = true;
  s.own.push(JSON.parse(JSON.stringify(PORRIDGE)));
  s.fixed = PORRIDGE.id; // festes Frühstück Mo–Fr wie in FoodFlow
  const cat = FF.buildCatalog(s);
  FF.fillDates(s, cat, FF.weekDates(FF.mondayOf(today)), FF.addDays(FF.mondayOf(today), -7));
  return s;
}
test('food: ohne FoodFlow-Daten gibt es nichts zu lesen', () => {
  eq(food.read(memStorage(), FF), null);
  eq(food.read(memStorage({ 'foodflow-v2': '{kaputt' }), FF), null);
});
test('food: Tagesansicht mit Mahlzeiten, Zielen und Summen', () => {
  const st = memStorage({ 'foodflow-v2': JSON.stringify(foodState()) });
  const f = food.read(st, FF);
  const d = food.day(f, FF, '2026-12-14');
  eq(d.training, true); eq(d.goals.kcal, 2900); eq(d.goals.p, 150);
  eq(d.meals.map(m => m.k), ['b', 'm', 'a', 's'], 'Pre/Post-Workout nur wenn geplant');
  ok(d.meals.every(m => m.name && m.recipeId && m.eaten === false), 'Mahlzeiten mit Rezept');
  ok(d.meals.every(m => m.label === FF.MEALS[m.k]), 'Bezeichnung aus FoodFlow');
  ok(d.totals.planned[0] > 0 && d.totals.done === 0, 'Summen');
});
test('food: Abhaken schreibt genau wie FoodFlow', () => {
  const s = foodState(); s.zukunft = { bleibt: true };
  const st = memStorage({ 'foodflow-v2': JSON.stringify(s) });
  const f = food.read(st, FF);
  const r = FF.resolve(f.state, f.byId, '2026-12-14', 'm').recipe;
  eq(food.toggleEaten(st, FF, '2026-12-14', 'm'), true);
  const raw = JSON.parse(st.getItem('foodflow-v2'));
  eq(raw.eaten['2026-12-14:m'], { name: r.name, portions: 1, id: r.id, emoji: r.emoji || '' });
  eq(raw.zukunft, { bleibt: true }, 'unbekannte Felder bleiben');
  eq(FF.migrate(raw).eaten['2026-12-14:m'].id, r.id, 'FoodFlow liest es wieder ein');
  eq(food.day(food.read(st, FF), FF, '2026-12-14').meals.find(m => m.k === 'm').eaten, true);
  eq(food.toggleEaten(st, FF, '2026-12-14', 'm'), false);
  eq(JSON.parse(st.getItem('foodflow-v2')).eaten['2026-12-14:m'], undefined, 'zurückgenommen');
});
test('food: leerer Platz lässt sich nicht abhaken', () => {
  const st = memStorage({ 'foodflow-v2': JSON.stringify(foodState()) });
  eq(food.toggleEaten(st, FF, '2026-12-14', 'v'), false);
  eq(Object.keys(JSON.parse(st.getItem('foodflow-v2')).eaten), []);
});
test('food: Design gemeinsam mit FoodFlow', () => {
  const st = memStorage({ 'foodflow-v2': JSON.stringify(foodState()) });
  eq(food.theme(st), { skin: 'original', mode: 'dark' });
  eq(food.setTheme(st, 'coast', 'light'), true);
  eq(food.theme(st), { skin: 'coast', mode: 'light' });
  const empty = memStorage();
  eq(food.setTheme(empty, 'berry', 'dark'), false, 'ohne FoodFlow nichts anlegen');
  eq(empty.getItem('foodflow-v2'), null);
  eq(food.theme(empty, { skin: 'berry', mode: 'light' }), { skin: 'berry', mode: 'light' }, 'Ersatz');
});
test('food: Sicherung importieren', () => {
  const st = memStorage();
  eq(food.importBackup(st, FF, JSON.stringify(foodState())).ok, true);
  ok(food.read(st, FF), 'danach lesbar');
  eq(food.importBackup(st, FF, '{nicht json').ok, false);
  const bad = food.importBackup(st, FF, JSON.stringify({ hallo: 1 }));
  eq(bad.ok, false); ok(/FoodFlow/.test(bad.message), 'verständliche Meldung');
});
test('food: morgen geplant', () => {
  const st = memStorage({ 'foodflow-v2': JSON.stringify(foodState()) });
  const f = food.read(st, FF);
  eq(food.planStatus(f, FF, '2026-12-15'), { planned: 3, total: 3 });
  f.raw.days['2026-12-15'].meals.a.id = null;
  const f2 = food.read(memStorage({ 'foodflow-v2': JSON.stringify(f.raw) }), FF);
  eq(food.planStatus(f2, FF, '2026-12-15'), { planned: 2, total: 3 });
  eq(food.planStatus(f2, FF, '2026-12-19'), { planned: 2, total: 2 }, 'Wochenende: Frühstück frei wählbar');
});
test('food: FoodFlow 9.7 liegt unverändert bei', () => {
  const want = {
    'app.js': '3a342e4e5ded50b4c3a9957e5a164da975c9a0e43a1716aaf1a1703db41118d0',
    'core.js': '079988e1b177dc53af4bc47ab713c1461d99ca55c22a95ee57f3eb9b483a1c2b',
    'discover.js': 'db82b5c60a22eaa1861db21ee611b08d5cf169df9b0902b5c3ddbb1310c02ecd',
    'index.html': 'b826491644405b37a0eceeaa83051855ec869e8f321b2533d49df7edde48dea1',
    'rezepte.js': '4f9105df74f9bf0cf5f48fff2e16ab875dd9dcd000498fbd999c6f706d3c4129',
    'scan.js': '18266e59a7b8c5d9a0fe42a7697e00bf03d5eb0308e9b3d8d449ca5fa724b045',
    'style.css': 'f12670639123e023ebe210ad827db84d69e8e58fb508fbb0c50e8e4bb0c40f80'
  };
  for (const [f, h] of Object.entries(want)) eq(crypto.createHash('sha256').update(fs.readFileSync(path.join(WEB, 'foodflow', f))).digest('hex'), h, f);
});

/* ---------------- Gamification ---------------- */
function played({ days = ['2026-12-10', '2026-12-11', '2026-12-12'], skip = [], partial = {} } = {}) {
  const s = foodState('2026-12-10');
  const cat = FF.buildCatalog(s), byId = new Map(cat.map(r => [r.id, r]));
  FF.fillDates(s, cat, FF.weekDates('2026-12-14'), '2026-12-01');
  for (const date of days) {
    if (skip.includes(date)) continue;
    const d = FF.ensureDay(s, date);
    if (!d.meals.b.id) d.meals.b.id = PORRIDGE.id; // Wochenende: Frühstück selbst gewählt
    const keys = partial[date] || ['b', 'm', 'a', 's'];
    for (const k of keys) { const r = FF.resolve(s, byId, date, k).recipe; if (r) s.eaten[date + ':' + k] = { name: r.name, portions: 1, id: r.id, emoji: r.emoji || '' }; }
  }
  return s;
}
const dfBase = () => store.defaults();
function run(s, { today = '2026-12-12', df = dfBase(), T2 = null, now } = {}) {
  const st = memStorage({ 'foodflow-v2': JSON.stringify(s) });
  return game.evaluate({ FF, food: food.read(st, FF), df, tt: T2, today, now: now || at(...today.split('-').map(Number), 18, 0) });
}
test('game: Level-Schwellen', () => {
  eq(game.levelFor(0), { level: 1, name: 'Startblock', from: 0, to: 100, progress: 0 });
  eq(game.levelFor(100).level, 2); eq(game.levelFor(299).level, 2); eq(game.levelFor(300).level, 3);
  eq(game.levelFor(200).progress, 0.5); eq(game.levelFor(4500).name, 'Legende');
  eq(game.levelFor(5500).name, 'Legende II');
});
test('game: XP aus abgehakten Mahlzeiten', () => {
  const r = run(played());
  const d = r.days['2026-12-12'];
  eq([d.meals, d.done, d.allDone, d.plan], [4, 4, true, true]);
  eq(d.xp, 10 * d.done + 30 + (d.proteinHit ? 20 : 0) + 10 + (d.checkin ? 5 : 0) + (d.study ? 15 : 0));
  eq(r.xp, Object.values(r.days).reduce((a, x) => a + x.xp, 0), 'Summe der Tage');
});
test('game: Zurücknehmen kostet genau die Punkte', () => {
  const full = run(played()).days['2026-12-12'];
  const less = run(played({ partial: { '2026-12-12': ['b', 'm', 'a'] } })).days['2026-12-12'];
  eq(full.xp - less.xp, 10 + 30 + (full.proteinHit && !less.proteinHit ? 20 : 0));
});
test('game: Bonus erst ab zwei Mahlzeiten', () => {
  const s = played({ days: ['2026-12-12'] });
  const d = FF.ensureDay(s, '2026-12-12');
  for (const k of ['m', 'a', 's']) d.meals[k].active = false;
  for (const k of ['m', 'a', 's']) delete s.eaten['2026-12-12:' + k];
  const r = run(s).days['2026-12-12'];
  eq([r.meals, r.done, r.allDone], [1, 1, false]);
});
test('game: Eiweißziel', () => {
  const s = played({ days: ['2026-12-12'] });
  s.settings.p = 30; // niedriges Ziel → erreicht
  const r = run(s).days['2026-12-12'];
  eq(r.proteinHit, true); eq(r.proteinGoal, 30);
});
test('game: Serie bis gestern, heute zählt erst wenn erreicht', () => {
  eq(run(played()).streak, { current: 3, best: 3, todayDone: true });
  const open = run(played({ partial: { '2026-12-12': ['b'] } }));
  eq(open.streak, { current: 2, best: 2, todayDone: false });
  const gap = run(played({ skip: ['2026-12-10'] }), { today: '2026-12-12' });
  eq(gap.streak.current, 2);
  const broken = run(played({ skip: ['2026-12-11'] }));
  eq([broken.streak.current, broken.streak.best], [1, 1]);
});
test('game: Reinschauen und Lernen', () => {
  const df = dfBase();
  df.game.checkins['2026-12-12'] = '06:40';
  df.game.study['2026-12-12'] = true;
  const base = run(played()).days['2026-12-12'].xp;
  const r = run(played(), { df }).days['2026-12-12'];
  eq(r.xp - base, 5 + 15);
});
test('game: Lern-Quest nur bei Arbeit in den nächsten 7 Tagen', () => {
  const q = run(played(), { T2: T }).quests.map(x => x.id);
  eq(q, ['meals', 'protein', 'study']);
  const study = run(played(), { T2: T }).quests[2];
  ok(/Mathe/.test(study.title), study.title);
  const far = run(played({ days: ['2026-12-08'] }), { T2: T, today: '2026-12-08' }).quests.map(x => x.id);
  eq(far, ['meals', 'protein', 'plan']);
});
test('game: „Morgen geplant“ rastet ein', () => {
  const r = run(played(), { today: '2026-12-13' });
  eq(r.latch, { '2026-12-13': { plan: true } });
  ok(r.quests.find(x => x.id === 'plan').done, 'Quest erledigt');
  const df = dfBase(); df.game.latch['2026-12-11'] = { plan: true };
  const r2 = run(played(), { df });
  eq(r2.days['2026-12-11'].plan, true);
});
test('game: Abzeichen mit Datum, neue werden gemeldet', () => {
  const r = run(played());
  const first = r.badges.find(b => b.id === 'first');
  eq(first.earned, '2026-12-10');
  ok(r.newBadges.some(b => b.id === 'first' && b.date === '2026-12-10'), 'neu');
  const df = dfBase(); df.game.badges.first = '2026-12-10';
  ok(!run(played(), { df }).newBadges.some(b => b.id === 'first'), 'nicht doppelt');
  eq(r.badges.find(b => b.id === 'streak7').earned, null);
});
test('game: ohne FoodFlow bleibt alles ruhig', () => {
  const df = dfBase(); df.game.checkins['2026-12-12'] = '07:30';
  const r = game.evaluate({ FF, food: null, df, tt: null, today: '2026-12-12', now: at(2026, 12, 12, 9) });
  eq(r.xp, 5); eq(r.quests[0].id, 'meals'); eq(r.quests[0].action, 'food');
  eq(r.streak, { current: 0, best: 0, todayDone: false });
});
test('game: Zukunft zählt nicht', () => {
  const s = played({ days: ['2026-12-12', '2026-12-13'] });
  const r = run(s, { today: '2026-12-12' });
  eq(r.days['2026-12-13'], undefined);
});

/* ---------------- Zustand und Beispieldaten ---------------- */
test('store: Standardwerte und Reparatur', () => {
  const d = store.defaults();
  eq(d.version, 1); eq(d.timetable.url, ''); eq(d.prefs.game, true);
  const m = store.migrate({ version: 1, profile: { name: ' Alex ' }, timetable: { url: 'webcal://x/y.ics' }, game: { checkins: { '2026-12-12': '07:00', 'kaputt': 5 } } });
  eq(m.profile.name, 'Alex'); eq(m.timetable.url, 'https://x/y.ics'); eq(m.game.checkins, { '2026-12-12': '07:00' });
  eq(store.migrate('Unsinn'), store.defaults());
  const st = memStorage();
  ok(store.save(st, m)); eq(store.load(st).profile.name, 'Alex');
});
test('demo: Beispiel-Feed hat das Untis-Format', () => {
  const now = at(2026, 12, 16, 10, 0);
  const D = demo.ics(now);
  const T3 = tt.build(ics.parse(D.lessons), ics.parse(D.exams));
  ok(tt.lessonsOn(T3, '2026-12-16').length >= 4, 'Stunden heute');
  ok(T3.lessons.some(l => l.kind === 'cancelled') && T3.lessons.some(l => l.kind === 'changed'), 'Entfall und Änderung');
  ok(tt.upcomingExams(T3, now).length >= 1, 'Arbeit');
  ok(tt.breakAhead(T3, now), 'Ferien in Sicht');
  const s = demo.foodflow(FF, '2026-12-16');
  eq(FF.migrate(JSON.parse(JSON.stringify(s))).onboarded, true);
});

test('store: Beispielplan-Kennzeichen bleibt erhalten', () => {
  eq(store.defaults().foodDemo, false);
  eq(store.migrate({ foodDemo: true }).foodDemo, true);
  eq(store.migrate({ foodDemo: 'ja' }).foodDemo, false);
});

/* ---------------- Sicherung ---------------- */
const backup = require(path.join(WEB, 'js', 'backup.js'));
function realFood() { const s = demo.foodflow(FF, '2026-12-16'); return JSON.parse(JSON.stringify(s)); }
test('backup: Gesamtsicherung enthält beide Teile', () => {
  const df = store.defaults(); df.profile.name = 'Alex';
  const b = backup.make(df, realFood(), new Date('2026-12-12T10:00:00Z'));
  eq(b.app, 'DayFlow'); eq(b.format, 1); eq(b.exported, '2026-12-12T10:00:00.000Z');
  eq(b.dayflow.profile.name, 'Alex'); eq(b.foodflow.version, 2);
});
test('backup: Gesamtsicherung wird geprüft und eingespielt', () => {
  const df = store.defaults(); df.profile.name = 'Alex'; df.onboarded = true;
  const text = JSON.stringify(backup.make(df, realFood(), new Date()));
  const p = backup.parse(text, FF);
  eq(p.ok, true); eq(p.kind, 'dayflow'); eq(p.dayflow.profile.name, 'Alex'); eq(p.foodflow.onboarded, true);
  const st = memStorage({ 'foodflow-v2': '{"alt":true}' });
  eq(backup.apply(st, p).ok, true);
  eq(store.load(st).profile.name, 'Alex');
  eq(JSON.parse(st.getItem('foodflow-v2')).onboarded, true, 'FoodFlow ersetzt');
});
test('backup: Gesamtsicherung ohne FoodFlow lässt FoodFlow unangetastet', () => {
  const st = memStorage({ 'foodflow-v2': '{"bleibt":true}' });
  const p = backup.parse(JSON.stringify(backup.make(store.defaults(), null, new Date())), FF);
  eq(p.ok, true); eq(p.foodflow, null);
  backup.apply(st, p);
  eq(st.getItem('foodflow-v2'), '{"bleibt":true}');
});
test('backup: reine FoodFlow-Sicherung wird erkannt', () => {
  const p = backup.parse(JSON.stringify(realFood()), FF);
  eq(p.ok, true); eq(p.kind, 'foodflow'); eq(p.dayflow, null); eq(p.foodflow.version, 2);
});
test('backup: Unsinn wird mit verständlicher Meldung abgelehnt', () => {
  const a = backup.parse('kein json', FF);
  eq(a.ok, false); ok(/kein JSON/.test(a.message), a.message);
  const b = backup.parse('{"hallo":1}', FF);
  eq(b.ok, false); ok(/FoodFlow-Sicherung/.test(b.message), b.message);
  const c = backup.parse(JSON.stringify({ app: 'DayFlow', format: 1, dayflow: {}, foodflow: { kaputt: true } }), FF);
  eq(c.ok, false); ok(/FoodFlow/.test(c.message), c.message);
});
test('backup: leerer Speicher wird erkannt', () => {
  eq(backup.isEmpty(memStorage()), true);
  eq(backup.isEmpty(memStorage({ 'dayflow-v1': '{}' })), false);
  eq(backup.isEmpty(memStorage({ 'foodflow-v2': '{}' })), false);
});

/* ---------------- Auf einen Blick (Menüleiste, Tageswahl, Erinnerungen) ---------------- */
const glance = require(path.join(WEB, 'js', 'glance.js'));
test('glance: Menüleiste zeigt laufende Stunde, Pause und den nächsten Schultag', () => {
  eq(glance.menubar(T, at(2026, 12, 14, 8, 55)), 'Mathe · noch 20 min');
  eq(glance.menubar(T, at(2026, 12, 14, 8, 0)), 'Mathe · bis 09:15');
  eq(glance.menubar(T, at(2026, 12, 14, 9, 20)), '10:20 Deutsch · B07', 'Entfall wird übersprungen');
  eq(glance.menubar(T, at(2026, 12, 14, 7, 0)), '07:45 Mathe · R204');
  eq(glance.menubar(T, at(2026, 12, 14, 13, 0)), 'Di 07:45 Physik');
  eq(glance.menubar(T, at(2026, 12, 18, 10, 0)), 'frei', 'nächster Schultag zu weit weg');
  eq(glance.menubar(null, at(2026, 12, 14, 8, 0)), '');
});
test('glance: Karte zeigt heute, nach Schulschluss den nächsten Schultag', () => {
  eq(glance.focusDay(T, at(2026, 12, 14, 10, 0)), { key: '2026-12-14', label: 'Heute' });
  eq(glance.focusDay(T, at(2026, 12, 14, 13, 0)), { key: '2026-12-15', label: 'Morgen' });
  eq(glance.focusDay(T, at(2026, 12, 12, 10, 0)), { key: '2026-12-14', label: 'Montag' });
  eq(glance.focusDay(T, at(2026, 12, 18, 10, 0)), { key: '2027-06-14', label: 'Mo 14.06.' });
  eq(glance.focusDay(null, at(2026, 12, 14, 10, 0)), { key: '2026-12-14', label: 'Heute' });
});
test('glance: Erinnerungen vor Schulbeginn, nach Pausen und bei Änderungen', () => {
  const r = glance.reminders(T, at(2026, 12, 14, 6, 0), 5, 36);
  eq(r.map(x => new Date(x.at).toTimeString().slice(0, 5) + ' ' + x.title), [
    '07:40 Gleich: Mathe', '10:15 Gleich: Deutsch', '11:20 Gleich: 😡 Spanisch GRR 😡', '07:40 Gleich: Physik', '11:20 Gleich: Sport'
  ]);
  eq(r[0].body, '07:45 · R204 · Müller');
  eq(r[1].body, '10:20 · B07 · Raumänderung: A12 → B07');
  ok(r.every(x => /^dayflow-/.test(x.id)), 'eindeutige Kennung');
  eq(glance.reminders(T, at(2026, 12, 14, 7, 42), 5, 3).map(x => x.title), ['Gleich: Deutsch'], 'Vergangenes entfällt');
  eq(glance.reminders(null, at(2026, 12, 14, 6, 0), 5, 36), []);
});

/* ---------------- Brücke zur Mac-App ---------------- */
test('native: Menüleiste ein- und ausblenden wird an die Mac-App gemeldet', () => {
  const sent = [];
  globalThis.webkit = { messageHandlers: { native: { postMessage: m => sent.push(m) } } };
  const modPath = path.join(WEB, 'js', 'native.js');
  delete require.cache[require.resolve(modPath)];
  try {
    require(modPath);
    const native = globalThis.DF.native;
    ok(native.has, 'Brücke erkannt');
    native.status('Mathe · noch 20 min', ['Heute:', '08:00 Mathe'], true);
    native.status('', [], false);
    eq(sent.map(m => [m.cmd, m.data.title, m.data.visible]), [['status', 'Mathe · noch 20 min', true], ['status', '', false]]);
    eq(sent[0].data.items, ['Heute:', '08:00 Mathe']);
  } finally { delete globalThis.webkit; delete require.cache[require.resolve(modPath)]; }
});

/* ---------------- Modulare Startseite ---------------- */
const layout = require(path.join(WEB, 'js', 'layout.js'));
const info = require(path.join(WEB, 'js', 'body-info.js'));
const parts = require(path.join(WEB, 'js', 'body-parts.js'));
const layers = require(path.join(WEB, 'js', 'body-layers.js'));
const studies = require(path.join(WEB, 'js', 'body-studies.js'));
const moves = require(path.join(WEB, 'js', 'stretches.js'));

test('layout: Reihe füllen, Lücken nutzen, Kanten bündig, nichts überlappt', () => {
  const p = layout.pack([{ id: 'a', w: 4, h: 500 }, { id: 'b', w: 8, h: 200 }, { id: 'c', w: 4, h: 280 }, { id: 'd', w: 12, h: 100 }], 16);
  eq([p.pos.b.x, p.pos.b.y], [4, 0]); eq([p.pos.c.x, p.pos.c.y, p.pos.c.h], [4, 216, 284], 'c steht unter b und schließt unten ab');
  eq([p.pos.d.y, p.height], [516, 616]);
  let seed = 3; const rnd = n => (seed = (seed * 16807) % 2147483647) % n;
  for (let run = 0; run < 300; run++) {
    const items = Array.from({ length: 1 + rnd(14) }, (_, i) => ({ id: 'w' + i, w: layout.WIDTHS[rnd(5)], h: 100 + rnd(500), fixed: rnd(3) === 0 })), q = layout.pack(items, 16), l = Object.values(q.pos);
    eq(l.length, items.length);
    for (const a of l) { ok(a.x >= 0 && a.x + a.w <= 12 && a.y + a.h <= q.height); for (const b of l) if (a !== b) ok(a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h, 'Überlappung im Lauf ' + run); }
  }
});
test('layout: alte Daten bekommen die Standardseite, kaputte werden repariert, leer bleibt leer', () => {
  eq(store.migrate({ onboarded: true }).home.widgets.map(w => w.id), layout.fromTemplate('standard').map(w => w.id));
  eq(store.migrate({ home: { widgets: [] } }).home.widgets, []);
  const d = store.migrate({ home: { widgets: [{ id: 'tt', type: 'tt', w: 5, h: 999 }, { type: 'tt' }, { type: 'gibtsnicht' }, { id: 'note-2', type: 'note' }, { id: '"><x', type: 'note' }, null, { type: 'constructor' }], data: { 'note-2': { text: 'a' }, __proto__: { x: 1 }, 'count-1': { title: 'WK', date: 'morgen' } } } });
  eq(d.home.widgets, [{ id: 'tt', type: 'tt', w: 4, h: 60 }, { id: 'note-2', type: 'note', w: 4, h: 0 }]);
  eq(d.home.data, { 'note-2': { text: 'a' }, 'count-1': { title: 'WK', date: '' } });
});
test('layout: Vorlagen sind gültig, entfernte Notizen kommen zurück', () => {
  for (const k of Object.keys(layout.TEMPLATES)) { const l = layout.fromTemplate(k); eq(layout.clean(l), l, k); }
  eq(layout.create('note', [], { 'note-3': { text: 'x' } }).id, 'note-3');
  eq(layout.create('note', [{ id: 'note-1' }], { 'note-1': {} }).id, 'note-2');
});
test('store: Schmerz, Aufgaben, Trinken und Schlaf werden geprüft', () => {
  const d = store.migrate({ body: { log: { '2026-12-14': { wade: { l: 2, r: 9 }, quatsch: { l: 1 } }, x: {} }, done: { '2026-12-14': ['sleep', 'sleep', '<x>'] } }, tools: { todos: [{ text: 'a' }, { text: ' ' }, 5], water: { '2026-12-14': 3, '2026-12-15': -1 }, waterGoal: 99, sleep: { '2026-12-14': 7.6 }, timer: { mode: 'focus', total: 1500, end: 5, left: 9 } } });
  eq(d.body, { log: { '2026-12-14': { wade: { l: 2 } } }, done: { '2026-12-14': ['sleep'] } });
  eq(d.tools, { todos: [{ id: 1, text: 'a', done: '' }], water: { '2026-12-14': 3 }, waterGoal: 8, sleep: { '2026-12-14': 7.5 }, timer: { mode: 'focus', total: 1500, end: 5, left: 9 } });
  eq(store.migrate(JSON.parse(JSON.stringify(d))), d, 'zweimal prüfen ändert nichts');
});

/* ---------------- Körper ---------------- */
test('Körper: jede Gruppe hat Muskeln, Text, Regeneration und Schmerzbilder mit Arzt-Hinweis', () => {
  const groups = [...new Set(parts.PARTS.map(p => p.group))].sort();
  eq(Object.keys(info.GROUPS).sort(), groups); eq(info.ORDER.slice().sort(), groups);
  for (const g of Object.values(info.GROUPS)) {
    ok(g.text.length > 60 && g.text.length < 330 && g.regen.length >= 3 && g.pains.length >= 2, g.key);
    for (const p of g.pains) { ok(info.LEVELS[p.level] && p.feel && p.cause && p.help.length && p.doctor, g.key + ' ' + p.label); ok(p.zone.from >= 0 && p.zone.to <= 1 && p.zone.from < p.zone.to); for (const k of p.zone.keys || []) eq(parts.byKey[k].group, g.key, p.label); }
  }
});
test('Körper: Modell passt zu den Muskeln', () => {
  const dir = path.join(WEB, 'assets', 'body'), m = JSON.parse(fs.readFileSync(path.join(dir, 'body.json'), 'utf8'));
  eq(fs.statSync(path.join(dir, 'body.bin')).size, m.vertices * 12 + m.indices * 4);
  const keys = new Set(m.items.map(i => i[0]));
  for (const p of parts.PARTS) { ok(keys.has(p.key), p.key + ' fehlt im Modell'); const s = m.items.filter(i => i[0] === p.key).map(i => i[1]).sort(); eq(s, p.mid ? [''] : ['l', 'r'], p.key); }
  for (const p of layers.PARTS) eq(m.items.filter(i => i[0] === p.key).map(i => i[1]).sort(), p.mid ? [''] : ['l', 'r'], p.key);
  eq(m.items.length, [...parts.PARTS, ...layers.PARTS].reduce((n, p) => n + (p.mid ? 1 : 2), 0), 'nichts Unbekanntes im Modell');
  ok(m.items.length < 512, 'Zustandstextur ist 512 breit'); eq(Object.keys(m.ranges), ['bone', 'muscle', 'nerve', 'fascia', 'skin']);
  eq(Object.values(m.ranges).reduce((at, [from, n]) => { eq(from, at); return at + n; }, 0), m.indices, 'Bereiche lückenlos');
  const lic = fs.readFileSync(path.join(dir, 'LIZENZ.md'), 'utf8'); for (const t of ['CC BY-SA 4.0', 'CC BY-SA 3.0', 'Winkler', 'Dundee']) ok(lic.includes(t), t + ' fehlt in LIZENZ.md');
});
test('Körper: Nerven und Faszien verweisen auf echte Muskeln, Übungen und Studien', () => {
  for (const p of layers.PARTS) {
    ok(p.key.startsWith(p.layer === 'nerve' ? 'n_' : 'f_') && !parts.byKey[p.key] && !info.GROUPS[p.key], p.key); ok(p.title && p.la && p.src.length && p.text.length > 30 && p.text.length < 330, p.key);
    for (const k of p.muscles) ok(parts.byKey[k], p.key + ' → ' + k); for (const k of p.ex) ok(moves.EX[k], p.key + ' → ' + k); for (const k of p.st) ok(studies.STUDIES[k], p.key + ' → ' + k);
    ok(layers.LAYER[p.layer].regions.some(r => r[1] === p.region), p.key + ' steht in keiner Liste'); ok(['front', 'back', 'side'].includes(p.view), p.key);
    if (p.layer === 'nerve' || p.sign) ok(p.doctor || !p.sign || p.key === 'f_ruecken', p.key + ': Zeichen ohne Arzt-Hinweis');
  }
  for (const p of parts.PARTS) ok(layers.nervesOf(p.key).length || layers.MISSING[p.key] || ['linea', 'achilles', 'plantarfaszie'].includes(p.key), p.key + ' ohne Nerv und ohne Hinweis');
  ok(/112/.test(layers.byKey.n_gehirn.doctor) && /112/.test(layers.byKey.n_ischiadicus.doctor) && /112/.test(layers.byKey.n_facialis.doctor), 'Notfallzeichen');
});
test('Mobility Coach: jede Muskelgruppe hat eine Übung mit Video, Schritten und Dosis', () => {
  for (const g of Object.keys(info.GROUPS)) ok(moves.ofGroup(g).length, g + ' ohne Übung');
  for (const e of Object.values(moves.EX)) {
    ok(/^[A-Za-z0-9_-]{11}$/.test(e.vid) && /^\d+:\d\d$/.test(e.len) && e.ch, e.id + ' Video'); ok(e.steps.length >= 3 && e.dose && moves.KIND[e.kind] && Array.isArray(e.st), e.id);
    for (const g of e.g) ok(info.GROUPS[g], e.id + ' → ' + g); for (const k of e.aim) ok(parts.byKey[k], e.id + ' → ' + k); for (const k of e.st) ok(studies.STUDIES[k], e.id + ' → ' + k);
  }
  for (const k of moves.BASE) ok(studies.STUDIES[k], k);
});
test('Studien: Stufe, Aussage und DOI vollständig, jede wird benutzt', () => {
  const all = Object.values(studies.STUDIES), used = new Set([...layers.PARTS.flatMap(p => p.st), ...Object.values(moves.EX).flatMap(e => e.st), ...moves.BASE, ...Object.values(layers.LAYER).flatMap(l => l.base)]);
  for (const s of all) { ok(studies.LEVEL[s.level] && / (19|20)\d\d$/.test(s.who) && s.kind && s.text.length > 30 && s.text.length < 330, s.id); ok(/^10\.\d{4,}\/\S+$/.test(s.doi), s.id + ' DOI'); ok(used.has(s.id), s.id + ' wird nirgends gezeigt'); }
  eq(new Set(all.map(s => s.doi.toLowerCase())).size, all.length, 'keine doppelte DOI');
});
test('Videos: nur der datensparsame YouTube-Player ist erlaubt, App und Browser nutzen dieselbe Adresse', () => {
  const html = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8'), swift = fs.readFileSync(path.join(__dirname, '..', 'macos', 'Sources', 'Video.swift'), 'utf8');
  eq(html.match(/frame-src ([^;]*);/)[1], "'self' dayflow: https://www.youtube-nocookie.com");
  ok(swift.includes(moves.embedUrl('\\(id)')), 'Adresse in Video.swift'); ok(!/youtube/.test(html.replace(/frame-src[^;]*;/, '')), 'nichts lädt ohne Klick');
});
test('Körper: Regeneration schont schmerzende Muskeln, Suche findet deutsch und lateinisch', () => {
  const r = info.recovery({ training: true, yesterdayTraining: true, log: { wade: { l: 3 } }, hour: 15 });
  ok(r[0].title.includes('nicht belasten')); ok(!r.some(i => i.id === 'roll'), 'kein Ausrollen bei schmerzendem Bein'); ok(r.length >= 3 && r.length <= 5);
  eq(info.search('gluteus max', parts.PARTS)[0], { group: 'gesaess', part: 'gluteusmax' }); eq(info.search('gesass', parts.PARTS)[0].group, 'gesaess'); eq(info.search('  ', parts.PARTS), []);
});

/* ---------------- Ablauf ---------------- */
let failed = 0;
for (const t of tests) {
  if (only && !t.name.includes(only)) continue;
  try { t.fn(); console.log('✓ ' + t.name); } catch (e) { failed++; console.log('✗ ' + t.name + '\n    ' + e.message); }
}
const count = tests.filter(t => !only || t.name.includes(only)).length;
console.log(failed ? `\n${failed} von ${count} Tests fehlgeschlagen.` : `\nOK: ${count} Tests bestanden.`);
process.exit(failed ? 1 : 0);
