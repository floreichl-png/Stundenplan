/* DayFlow · Stundenplan-Logik. Ohne DOM, testbar in Node.
   Versteht das Format von untis_ical.py: Präfixe „Entfall:“, „Änderung:“, „Prüfung:“,
   STATUS:CANCELLED und Beschreibungszeilen wie „Lehrkraft: …“, „Raumänderung: …“. */
(function (root) {
'use strict';

const LESSON_PREFIX = [['Entfall: ', 'cancelled'], ['Änderung: ', 'changed'], ['Prüfung: ', 'exam']];
const EXAM_PREFIX = /^📝\s*Arbeit:\s*/;
const CHANGE_LINES = ['Raumänderung:', 'Vertretung für:'];
const INFO_LINES = ['Hinweis:', 'Info:', 'Stundentext:'];
const EXAM_KIND = /^(Klassenarbeit|Klausur|Kursarbeit|Schulaufgabe|Stegreifaufgabe|Kurzarbeit|Arbeit|Test|Kurztest|Vokabeltest|Lernkontrolle|Leistungsnachweis|Leistungskontrolle|Prüfung|Abitur|Probeabitur|Referat|Präsentation|GFS)\b/i;

/* ---------- Datum (lokale Zeit, 12 Uhr gegen Sommerzeit-Sprünge) ---------- */
function pad(n) { return String(n).padStart(2, '0'); }
function dateKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function parseKey(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); }
function addDays(k, n) { const d = parseKey(k); d.setDate(d.getDate() + n); return dateKey(d); }
function weekday(k) { return (parseKey(k).getDay() + 6) % 7; } // 0 = Montag … 6 = Sonntag
function mondayOf(k) { return addDays(k, -weekday(k)); }
function daysBetween(a, b) { return Math.round((parseKey(b) - parseKey(a)) / 864e5); }
function minutes(a, b) { return (b - a) / 60000; }

function lessonFrom(ev) {
  let summary = ev.summary.trim(), kind = 'normal';
  for (const [p, k] of LESSON_PREFIX) if (summary.startsWith(p)) { summary = summary.slice(p.length); kind = k; break; }
  if (ev.status === 'CANCELLED') kind = 'cancelled';
  let teacher = '';
  const changes = [], info = [];
  for (const line of ev.description.split('\n').map(s => s.trim()).filter(Boolean)) {
    if (line.startsWith('Lehrkraft:')) teacher = line.slice(10).trim();
    else if (CHANGE_LINES.some(p => line.startsWith(p))) changes.push(line);
    else if (INFO_LINES.some(p => line.startsWith(p))) info.push(line);
    else info.push(line);
  }
  return {
    id: ev.uid || dateKey(ev.start) + '-' + ev.start.getTime(), date: dateKey(ev.start), start: ev.start, end: ev.end,
    subject: summary || 'Unterricht', room: ev.location.trim(), teacher, kind, changes, info
  };
}

function examFrom(ev) {
  let summary = ev.summary.trim(), cancelled = ev.status === 'CANCELLED';
  if (summary.startsWith('Entfall: ')) { summary = summary.slice(9); cancelled = true; }
  const subject = summary.replace(EXAM_PREFIX, '').trim() || 'Arbeit';
  const lines = ev.description.split('\n').map(s => s.trim()).filter(Boolean);
  let kind = '', teacher = '';
  if (lines.length && EXAM_KIND.test(lines[0]) && lines[0].length <= 40) kind = lines.shift();
  const notes = [];
  for (const l of lines) { if (l.startsWith('Lehrkraft:')) teacher = l.slice(10).trim(); else notes.push(l); }
  return {
    id: ev.uid || 'x-' + ev.start.getTime(), date: dateKey(ev.start), start: ev.start, end: ev.end, allDay: ev.allDay,
    subject, kind, room: ev.location.trim(), teacher, notes, cancelled
  };
}

/** Baut den Stundenplan aus dem Stunden-Kalender und (optional) dem Arbeiten-Kalender. */
function build(lessonsCal, examsCal) {
  const lessons = ((lessonsCal && lessonsCal.events) || []).filter(e => !e.allDay).map(lessonFrom).sort((a, b) => a.start - b.start);
  const exams = ((examsCal && examsCal.events) || []).map(examFrom).sort((a, b) => a.start - b.start);
  return { lessons, exams, first: lessons.length ? lessons[0].date : null, last: lessons.length ? lessons[lessons.length - 1].date : null };
}

function lessonsOn(T, key) { return T.lessons.filter(l => l.date === key); }
function units(l) { return Math.max(1, Math.round(minutes(l.start, l.end) / 45)); }
function active(list) { return list.filter(l => l.kind !== 'cancelled'); }
/** Schulstunden (à 45 min) einer Liste, ohne Entfall: eine Doppelstunde zählt zwei. */
function totalUnits(list) { return active(list).reduce((a, l) => a + units(l), 0); }

/** Was ist gerade? state: during | break | before | after | free */
function nowNext(T, now) {
  const key = dateKey(now), today = active(lessonsOn(T, key));
  const lastEnd = today.length ? today.reduce((m, l) => (l.end > m ? l.end : m), today[0].end) : null;
  const current = today.find(l => l.start <= now && now < l.end) || null;
  const next = today.find(l => l.start >= (current ? current.end : now) && l !== current) || null;
  const base = { current, next, lastEnd, progress: 0, minutesLeft: 0, minutesUntil: 0, nextDay: null };
  if (current) {
    return { ...base, state: 'during', progress: Math.min(1, Math.max(0, minutes(current.start, now) / minutes(current.start, current.end))), minutesLeft: Math.ceil(minutes(now, current.end)) };
  }
  if (next) {
    const started = today.some(l => l.end <= now);
    return { ...base, state: started ? 'break' : 'before', minutesUntil: Math.ceil(minutes(now, next.start)) };
  }
  const later = T.lessons.find(l => l.date > key && l.kind !== 'cancelled');
  const nextDay = later ? { key: later.date, first: later, count: totalUnits(lessonsOn(T, later.date)) } : null;
  return { ...base, state: today.length ? 'after' : 'free', nextDay };
}

/** Sieben Tage ab Montag mit Stunden, Einheiten (à 45 min), Entfall, Änderungen und Arbeiten. */
function weekDays(T, mondayKey) {
  return Array.from({ length: 7 }, (_, i) => {
    const key = addDays(mondayKey, i), lessons = lessonsOn(T, key);
    return {
      key, lessons,
      units: totalUnits(lessons),
      cancelled: lessons.filter(l => l.kind === 'cancelled').length,
      changed: lessons.filter(l => l.kind === 'changed').length,
      exams: T.exams.filter(x => x.date === key)
    };
  });
}

/** Geschaffte Schulstunden dieser Woche (Einheiten à 45 min, ohne Entfall). */
function weekProgress(T, now) {
  const mon = mondayOf(dateKey(now)), sun = addDays(mon, 6);
  let done = 0, total = 0;
  for (const l of active(T.lessons)) {
    if (l.date < mon || l.date > sun) continue;
    total += units(l);
    if (l.end <= now) done += units(l);
  }
  return { done, total, left: total - done };
}

/** Anstehende Arbeiten (ohne abgesagte) mit Tagen bis dahin. */
function upcomingExams(T, now) {
  const today = dateKey(now);
  return T.exams.filter(x => !x.cancelled && x.date >= today).map(x => ({ ...x, days: daysBetween(today, x.date) }));
}

/**
 * Nächste längere schulfreie Zeit (mind. 3 Wochentage ohne Unterricht hintereinander, danach wieder
 * Unterricht – so wird das Ende des Feeds nicht für Ferien gehalten).
 * → { start, end, days, schoolDaysLeft } oder null
 */
function breakAhead(T, now) {
  if (!T.last) return null;
  const school = new Set(T.lessons.map(l => l.date));
  const today = dateKey(now);
  for (let d = today; d < T.last; d = addDays(d, 1)) {
    if (weekday(d) >= 5 || school.has(d)) continue;
    let free = 0, x = d;
    while (x < T.last && !school.has(x)) { if (weekday(x) < 5) free++; x = addDays(x, 1); }
    if (free < 3 || x > T.last) { d = addDays(x, -1); continue; }
    let start = d;
    while (start > today && !school.has(addDays(start, -1))) start = addDays(start, -1);
    if (start === today && !school.has(today)) {
      // schon mitten drin: Beginn ist der Tag nach dem letzten Schultag
      let back = today;
      while (back > (T.first || today) && !school.has(addDays(back, -1))) back = addDays(back, -1);
      start = back;
    }
    const end = addDays(x, -1);
    let left = 0;
    for (let s = today; s < start; s = addDays(s, 1)) {
      const act = active(lessonsOn(T, s));
      if (act.length && (s !== today || act.some(l => l.end > now))) left++;
    }
    return { start, end, days: daysBetween(start, end) + 1, schoolDaysLeft: left };
  }
  return null;
}

const api = { build, dateKey, addDays, weekday, mondayOf, daysBetween, lessonsOn, units, totalUnits, nowNext, weekDays, weekProgress, upcomingExams, breakAhead };
root.DF = root.DF || {};
root.DF.tt = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
