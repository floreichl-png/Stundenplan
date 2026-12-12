/* DayFlow · Kalenderdateien (iCalendar) lesen. Ohne DOM, damit es auch in Node-Tests läuft.
   Unterstützt genau das, was der Untis-Feed (untis_ical.py) und übliche Kalender liefern:
   gefaltete Zeilen, Escapes, TZID-Zeiten, UTC-Zeiten, ganztägige Termine, verschachtelte VALARM. */
(function (root) {
'use strict';

const fmtCache = new Map();
function partsIn(tz) {
  if (!fmtCache.has(tz)) {
    fmtCache.set(tz, new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  }
  return fmtCache.get(tz);
}
/** Abstand der Zeitzone zu UTC in Minuten für einen Zeitpunkt (z. B. +60 im Winter für Berlin). */
function offsetMinutes(ts, tz) {
  const p = {};
  for (const x of partsIn(tz).formatToParts(new Date(ts))) p[x.type] = x.value;
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  return Math.round((asUtc - ts) / 60000);
}
/** Wandzeit in einer Zeitzone → echter Zeitpunkt. Bei unbekannter Zone gilt die lokale Zeit. */
function zonedToDate(y, mo, d, h, mi, s, tz) {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  try {
    const first = offsetMinutes(guess, tz);
    let ts = guess - first * 60000;
    const second = offsetMinutes(ts, tz);
    if (second !== first) ts = guess - second * 60000;
    return new Date(ts);
  } catch (e) {
    return new Date(y, mo - 1, d, h, mi, s);
  }
}

function unescapeText(v) {
  return String(v).replace(/\\([\\;,nN])/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c));
}
/** Teilt "NAME;PARAM=x;P2="a:b":WERT" am ersten Doppelpunkt außerhalb von Anführungszeichen. */
function splitLine(line) {
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') q = !q;
    else if (c === ':' && !q) return [line.slice(0, i), line.slice(i + 1)];
  }
  return null;
}
function parseHead(head) {
  const parts = [];
  let q = false, cur = '';
  for (const c of head) {
    if (c === '"') q = !q;
    if (c === ';' && !q) { parts.push(cur); cur = ''; } else cur += c;
  }
  parts.push(cur);
  const params = {};
  for (const p of parts.slice(1)) {
    const i = p.indexOf('=');
    if (i > 0) params[p.slice(0, i).toUpperCase()] = p.slice(i + 1).replace(/^"|"$/g, '');
  }
  return { name: parts[0].toUpperCase(), params };
}
function parseDate(value, params) {
  const v = String(value).trim();
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(v);
  if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  if (params.VALUE === 'DATE' || m[4] == null) return { date: new Date(y, mo - 1, d), allDay: true };
  const [h, mi, s] = [+m[4], +m[5], +(m[6] || 0)];
  if (m[7]) return { date: new Date(Date.UTC(y, mo - 1, d, h, mi, s)), allDay: false };
  if (params.TZID) return { date: zonedToDate(y, mo, d, h, mi, s, params.TZID), allDay: false };
  return { date: new Date(y, mo - 1, d, h, mi, s), allDay: false };
}

/**
 * Liest eine Kalenderdatei. Gibt nie einen Fehler aus, sondern { valid:false } bei Unsinn.
 * events: [{ uid, start, end, allDay, summary, location, description, status }]
 */
function parse(text) {
  const out = { valid: false, name: null, events: [] };
  if (typeof text !== 'string' || !text) return out;
  const lines = text.replace(/^﻿/, '').replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  let ev = null, nested = 0;
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line) continue;
    if (line === 'BEGIN:VCALENDAR') { out.valid = true; continue; }
    if (line === 'BEGIN:VEVENT') { ev = {}; nested = 0; continue; }
    if (ev && line.startsWith('BEGIN:')) { nested++; continue; }
    if (ev && line.startsWith('END:') && line !== 'END:VEVENT') { nested = Math.max(0, nested - 1); continue; }
    if (line === 'END:VEVENT') {
      if (ev && ev.start) {
        let end = ev.end;
        if (!end) { end = new Date(ev.start); if (ev.allDay) end.setDate(end.getDate() + 1); }
        out.events.push({
          uid: ev.uid || '', start: ev.start, end, allDay: !!ev.allDay,
          summary: ev.summary || '', location: ev.location || '', description: ev.description || '',
          status: (ev.status || '').toUpperCase()
        });
      }
      ev = null; continue;
    }
    const split = splitLine(line);
    if (!split) continue;
    const { name, params } = parseHead(split[0]);
    const value = split[1];
    if (!ev) { if (name === 'X-WR-CALNAME') out.name = unescapeText(value); continue; }
    if (nested) continue; // Inhalte von VALARM o. Ä. gehören nicht zum Termin
    switch (name) {
      case 'UID': ev.uid = value; break;
      case 'SUMMARY': ev.summary = unescapeText(value); break;
      case 'LOCATION': ev.location = unescapeText(value); break;
      case 'DESCRIPTION': ev.description = unescapeText(value); break;
      case 'STATUS': ev.status = value; break;
      case 'DTSTART': { const d = parseDate(value, params); if (d) { ev.start = d.date; ev.allDay = d.allDay; } break; }
      case 'DTEND': { const d = parseDate(value, params); if (d) ev.end = d.date; break; }
      default: break;
    }
  }
  out.events.sort((a, b) => a.start - b.start);
  return out;
}

/** Adresse aufräumen: Leerzeichen weg, webcal(s):// → https:// */
function toHttps(url) {
  return String(url == null ? '' : url).trim().replace(/^webcals?:\/\//i, 'https://');
}
/** Adresse des Arbeiten-Kalenders, wie ihn untis_ical.py daneben ablegt („…-arbeiten.ics“). */
function examsUrl(url) {
  const u = toHttps(url);
  if (!u || /-arbeiten\.ics(\?.*)?$/i.test(u)) return '';
  return /\.ics(\?.*)?$/i.test(u) ? u.replace(/\.ics(\?.*)?$/i, '-arbeiten.ics$1') : '';
}

const api = { parse, toHttps, examsUrl, zonedToDate };
root.DF = root.DF || {};
root.DF.ics = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
