/* DayFlow · „Auf einen Blick“: Text für die Menüleiste, welcher Tag auf der Startseite gezeigt wird,
   und Erinnerungen vor Stunden. Ohne DOM, testbar. */
(function (root) {
'use strict';

const tt = () => (root.DF && root.DF.tt) || (typeof require === 'function' ? require('./timetable.js') : null);
const WD_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const WD_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const pad = n => String(n).padStart(2, '0');
const hm = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
const active = T => T.lessons.filter(l => l.kind !== 'cancelled');

/** Kurzer Text für die Menüleiste: laufende Stunde, nächste Stunde oder der nächste Schultag. */
function menubar(T, now) {
  if (!T) return '';
  const T_ = tt(), n = T_.nowNext(T, now);
  if (n.state === 'during') {
    return n.minutesLeft > 60 ? `${n.current.subject} · bis ${hm(n.current.end)}` : `${n.current.subject} · noch ${n.minutesLeft} min`;
  }
  if (n.state === 'break' || n.state === 'before') return `${hm(n.next.start)} ${n.next.subject}` + (n.next.room ? ` · ${n.next.room}` : '');
  if (n.nextDay && T_.daysBetween(T_.dateKey(now), n.nextDay.key) <= 7) {
    return `${WD_SHORT[T_.weekday(n.nextDay.key)]} ${hm(n.nextDay.first.start)} ${n.nextDay.first.subject}`;
  }
  return 'frei';
}

/** Bezeichnung eines Tages relativ zu heute: Heute, Morgen, Wochentag oder „Mo 14.06.“. */
function dayLabel(todayKey, key) {
  const T_ = tt(), d = T_.daysBetween(todayKey, key);
  if (d === 0) return 'Heute';
  if (d === 1) return 'Morgen';
  if (d > 1 && d <= 6) return WD_LONG[T_.weekday(key)];
  return `${WD_SHORT[T_.weekday(key)]} ${key.slice(8, 10)}.${key.slice(5, 7)}.`;
}

/** Welcher Schultag gehört auf die Startseite? Heute, solange noch Unterricht kommt, sonst der nächste. */
function focusDay(T, now) {
  const T_ = tt(), today = T_.dateKey(now);
  if (!T) return { key: today, label: 'Heute' };
  const act = active(T);
  if (act.some(l => l.date === today && l.end > now)) return { key: today, label: 'Heute' };
  const next = act.find(l => l.date > today);
  return next ? { key: next.date, label: dayLabel(today, next.date) } : { key: today, label: 'Heute' };
}

/**
 * Erinnerungen `before` Minuten vor einer Stunde – aber nur, wenn es sich lohnt: erste Stunde des Tages,
 * nach einer Pause ab 15 Minuten oder bei einer Änderung. Nur Zeitpunkte zwischen jetzt und jetzt + hours.
 */
function reminders(T, now, before, hours) {
  if (!T) return [];
  const until = now.getTime() + hours * 3600e3, out = [], act = active(T);
  act.forEach((l, i) => {
    const prev = i > 0 && act[i - 1].date === l.date ? act[i - 1] : null;
    const gap = prev ? (l.start - prev.end) / 60000 : Infinity;
    if (gap < 15 && l.kind !== 'changed') return;
    const at = l.start.getTime() - before * 60000;
    if (at <= now.getTime() || at > until) return;
    const extra = l.kind === 'changed' && l.changes.length ? l.changes.join(' · ') : l.teacher;
    out.push({ id: 'dayflow-' + l.id, at, title: 'Gleich: ' + l.subject, body: [hm(l.start), l.room, extra].filter(Boolean).join(' · ') });
  });
  return out;
}

const api = { menubar, focusDay, dayLabel, reminders };
root.DF = root.DF || {};
root.DF.glance = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
