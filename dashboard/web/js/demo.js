/* DayFlow · Beispieldaten zum Ausprobieren (und für Tests/Screenshots). Der Beispiel-Feed hat
   exakt das Format von untis_ical.py; alle Namen sind erfunden. Ohne DOM, testbar. */
(function (root) {
'use strict';

const tt = () => (root.DF && root.DF.tt) || (typeof require === 'function' ? require('./timetable.js') : null);

// Unterrichtszeiten (Beginn/Ende in Minuten ab Mitternacht)
const P = [[465, 510], [510, 555], [575, 620], [620, 665], [685, 730], [730, 775], [820, 865], [865, 910]];
// Wochenplan: [Fach, Raum, Lehrkraft, erste Stunde, Anzahl Stunden]
const WEEK = [
  [['Mathe', 'R204', 'Neumann', 0, 2], ['Englisch', 'R110', 'Weber', 2, 1], ['Deutsch', 'A12', 'Schmidt', 3, 1], ['Spanisch', 'R015', 'Ortega', 4, 1], ['Sport', 'Halle', 'Wolf', 6, 2]],
  [['Physik', 'NW1', 'Klein', 0, 2], ['Geschichte', 'R220', 'Hoffmann', 2, 1], ['Mathe', 'R204', 'Neumann', 3, 1], ['Chemie', 'NW2', 'Fischer', 4, 2]],
  [['Deutsch', 'A12', 'Schmidt', 0, 1], ['Englisch', 'R110', 'Weber', 1, 1], ['Biologie', 'NW3', 'Becker', 2, 2], ['Gemeinschaftskunde', 'R301', 'Brandt', 4, 1]],
  [['Spanisch', 'R015', 'Ortega', 0, 1], ['Mathe', 'R204', 'Neumann', 1, 2], ['Informatik', 'R118', 'Lorenz', 3, 2], ['Deutsch', 'A12', 'Schmidt', 6, 1]],
  [['Englisch', 'R110', 'Weber', 0, 1], ['Physik', 'NW1', 'Klein', 1, 1], ['Geschichte', 'R220', 'Hoffmann', 2, 2]]
];

function pad(n) { return String(n).padStart(2, '0'); }
function esc(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
function stamp(key, min) { return key.replace(/-/g, '') + 'T' + pad(Math.floor(min / 60)) + pad(min % 60) + '00'; }
function vevent(uid, key, from, to, summary, location, description, cancelled, allDay) {
  const lines = ['BEGIN:VEVENT', `UID:${uid}@dayflow-demo`, 'DTSTAMP:20261201T000000Z'];
  if (allDay) {
    const T = tt();
    lines.push(`DTSTART;VALUE=DATE:${key.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${T.addDays(key, 1).replace(/-/g, '')}`);
  } else {
    lines.push(`DTSTART;TZID=Europe/Berlin:${stamp(key, from)}`, `DTEND;TZID=Europe/Berlin:${stamp(key, to)}`);
  }
  lines.push(`SUMMARY:${esc(summary)}`);
  if (location) lines.push(`LOCATION:${esc(location)}`);
  if (description) lines.push(`DESCRIPTION:${esc(description)}`);
  lines.push(cancelled ? 'STATUS:CANCELLED' : 'STATUS:CONFIRMED', 'END:VEVENT');
  return lines;
}
function calendar(name, events) {
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//stundenplan-ical//WebUntis//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(name)}`, 'X-WR-TIMEZONE:Europe/Berlin', ...events.flat(), 'END:VCALENDAR'].join('\r\n') + '\r\n';
}

/** Beispiel-Feed rund um „jetzt“: Vorwoche bis 5 Wochen voraus, Ferien in der übernächsten Woche. */
function ics(now) {
  const T = tt(), today = T.dateKey(now), monday = T.mondayOf(today);
  const holidayFrom = T.addDays(monday, 14), holidayTo = T.addDays(monday, 25);
  // Tag für Änderungen: heute, am Wochenende der nächste Montag
  const special = T.weekday(today) >= 5 ? T.addDays(monday, 7) : today;
  let examDay = T.addDays(today, 3);
  while (T.weekday(examDay) >= 5) examDay = T.addDays(examDay, 1);
  let testDay = T.addDays(today, 9);
  while (T.weekday(testDay) >= 5) testDay = T.addDays(testDay, 1);
  const lessons = [];
  for (let d = T.addDays(monday, -7); d <= T.addDays(monday, 34); d = T.addDays(d, 1)) {
    const wd = T.weekday(d);
    if (wd >= 5 || (d >= holidayFrom && d <= holidayTo)) continue;
    WEEK[wd].forEach(([subject, room, teacher, first, count], n) => {
      const from = P[first][0], to = P[first + count - 1][1];
      if (d === examDay && subject === 'Mathe') return; // Stunde zur Zeit der Arbeit steht im Arbeiten-Kalender
      let summary = subject, loc = room, desc = `Lehrkraft: ${teacher}`, cancelled = false;
      if (d === special && n === 1) { summary = `Entfall: ${subject}`; cancelled = true; }
      if (d === special && n === 2) { summary = `Änderung: ${subject}`; loc = 'B07'; desc += `\nRaumänderung: ${room} → B07`; }
      if (d === special && n === 3) { summary = `Änderung: ${subject}`; desc = 'Lehrkraft: Graf\nVertretung für: ' + teacher + '\nHinweis: Aufgaben im Moodle-Kurs'; }
      lessons.push(vevent(`${d}-${n}`, d, from, to, summary, loc, desc, cancelled, false));
    });
  }
  const exams = [
    vevent('ex-1', examDay, P[1][0], P[2][1], '📝 Arbeit: Mathe', 'R204', 'Klassenarbeit\nAnalysis: Ableitungen und Kurvendiskussion\nLehrkraft: Neumann', false, false),
    vevent('ex-2', testDay, 0, 0, '📝 Arbeit: Englisch', '', 'Vokabeltest\nUnit 4', false, true)
  ];
  return { lessons: calendar('Stundenplan', lessons), exams: calendar('Stundenplan – Arbeiten', exams) };
}

/** Beispiel-Zustand für FoodFlow: alles freigegeben, Woche geplant, die letzten Tage abgehakt. */
function foodflow(FF, today) {
  const s = FF.initial();
  for (const i of s.ingredients) i.status = 'like';
  for (const i of s.ingredients) if (['Tofu', 'Linsen', 'Lachs'].includes(i.name)) i.status = 'neutral';
  s.onboarded = true;
  s.trainingPattern = [true, true, false, true, true, true, false]; // Ruhetage Mittwoch und Sonntag
  s.own.push({ id: 'own-porridge', name: 'Bananen-Porridge', type: 'b', minutes: 10, emoji: '🥣', steps: 'Haferflocken mit Milch aufkochen, Banane in Scheiben dazu.', labels: ['Frühstück'], tags: 'Frühstück', manual: [null, null, null, null],
    items: [{ id: 'i0', amount: 80, unit: 'g', g: 80 }, { id: 'i1', amount: 250, unit: 'ml', g: null }, { id: 'i2', amount: 1, unit: 'Stück', g: null }] });
  s.own.push({ id: 'own-skyr', name: 'Skyr mit Beeren', type: 'b', minutes: 5, emoji: '🫐', steps: 'Skyr mit Beeren und etwas Honig.', labels: ['Frühstück'], tags: 'Frühstück', manual: [null, null, null, null],
    items: [{ id: 'i3', amount: 250, unit: 'g', g: 250 }, { id: 'i4', amount: 120, unit: 'g', g: 120 }, { id: 'i27', amount: 1, unit: 'EL', g: null }] });
  s.fixed = 'own-porridge';
  const cat = FF.buildCatalog(s), byId = new Map(cat.map(r => [r.id, r]));
  const monday = FF.mondayOf(today);
  const dates = [...FF.weekDates(FF.addDays(monday, -7)), ...FF.weekDates(monday), ...FF.weekDates(FF.addDays(monday, 7))];
  FF.fillDates(s, cat, dates, FF.addDays(monday, -7));
  for (const date of dates) {
    if (date >= today) break;
    const d = FF.ensureDay(s, date);
    if (!d.meals.b.id) d.meals.b.id = 'own-skyr';
    if (date < FF.addDays(today, -6)) continue;
    for (const k of FF.MEAL_KEYS) {
      if (!FF.slotOn(s, date, k)) continue;
      const r = FF.resolve(s, byId, date, k).recipe;
      if (r) s.eaten[date + ':' + k] = { name: r.name, portions: 1, id: r.id, emoji: r.emoji || '' };
    }
  }
  const td = FF.ensureDay(s, today);
  if (!td.meals.b.id) td.meals.b.id = 'own-skyr';
  const rb = byId.get(td.meals.b.id);
  if (rb) s.eaten[today + ':b'] = { name: rb.name, portions: 1, id: rb.id, emoji: rb.emoji || '' };
  return s;
}

const api = { ics, foodflow };
root.DF = root.DF || {};
root.DF.demo = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
