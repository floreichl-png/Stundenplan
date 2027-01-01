/* DayFlow · modulare Startseite: welche Kacheln es gibt, wie sie gespeichert und angeordnet werden.
   Raster mit 12 Spalten. Die Reihenfolge bestimmt den Platz, Lücken in einer Reihe werden gefüllt. Ohne DOM, testbar. */
(function (root) {
'use strict';
const COLS = 12, MAX = 30, UNIT = 20, H_MIN = 6, H_MAX = 60;
const WIDTHS = [3, 4, 6, 8, 12];
const WIDTH_NAMES = { 3: 'Schmal', 4: 'Normal', 6: 'Halb', 8: 'Breit', 12: 'Voll' };

/* w = Breite beim Hinzufügen, min = Mindestbreite in Pixeln, h = feste Höhe (0 = nach Inhalt) */
const TYPES = {
  hero: { title: 'Jetzt', desc: 'Laufende Stunde, was danach kommt und der Tag als Zeitstrahl', icon: 'clock', cat: 'Schule', w: 12, min: 420 },
  tt: { title: 'Stundenplan', desc: 'Alle Stunden von heute und dem nächsten Schultag', icon: 'week', cat: 'Schule', w: 4, min: 290 },
  exams: { title: 'Arbeiten', desc: 'Die nächsten Arbeiten und Tests', icon: 'exam', cat: 'Schule', w: 4, min: 280 },
  week: { title: 'Woche', desc: 'Sieben Tage mit Entfall, Änderungen und Training', icon: 'week', cat: 'Schule', w: 8, min: 520 },
  food: { title: 'Essen heute', desc: 'Mahlzeiten abhaken, Kalorien und Eiweiß', icon: 'leaf', cat: 'Ernährung', w: 4, min: 290 },
  water: { title: 'Trinken', desc: 'Gläser zählen bis zum Tagesziel', icon: 'drop', cat: 'Ernährung', w: 4, min: 220 },
  body: { title: '3D-Körper', desc: 'Hologramm mit deinen Schmerzstellen, anklickbar', icon: 'body', cat: 'Körper', w: 4, h: 26, min: 240 },
  recovery: { title: 'Regeneration heute', desc: 'Was heute guttut, passend zu Training und Schmerz', icon: 'heart', cat: 'Körper', w: 4, min: 270 },
  muscle: { title: 'Muskel des Tages', desc: 'Jeden Tag eine Muskelgruppe kurz erklärt', icon: 'body', cat: 'Körper', w: 4, min: 260 },
  sleep: { title: 'Schlaf', desc: 'Stunden eintragen und die letzten sieben Nächte sehen', icon: 'moon', cat: 'Körper', w: 4, min: 250 },
  quests: { title: 'Tagesquests', desc: 'Aufgaben des Tages mit XP', icon: 'star', cat: 'Spiel', w: 4, min: 290 },
  level: { title: 'Level und Serie', desc: 'XP, Level, Serie und Rekord', icon: 'trophy', cat: 'Spiel', w: 4, min: 230 },
  todo: { title: 'Aufgaben', desc: 'Eigene Liste zum Abhaken', icon: 'check', cat: 'Werkzeuge', w: 4, min: 240 },
  note: { title: 'Notiz', desc: 'Freies Textfeld, mehrere möglich', icon: 'note', cat: 'Werkzeuge', w: 4, min: 200, multi: true },
  timer: { title: 'Fokus-Timer', desc: 'Konzentriert lernen mit Pausen', icon: 'clock', cat: 'Werkzeuge', w: 4, min: 230 },
  count: { title: 'Countdown', desc: 'Tage bis zum Wettkampf, zur Fahrt oder zu den Ferien', icon: 'flag', cat: 'Werkzeuge', w: 3, min: 190, multi: true },
  clock: { title: 'Uhr', desc: 'Große Uhr mit Datum', icon: 'clock', cat: 'Werkzeuge', w: 3, min: 190 }
};
const CATS = ['Schule', 'Körper', 'Ernährung', 'Spiel', 'Werkzeuge'];

const TEMPLATES = {
  standard: { title: 'Standard', desc: 'Alles Wichtige im Blick', list: ['hero:12', 'tt:4', 'food:4', 'quests:4', 'week:12', 'body:4', 'recovery:4', 'exams:4', 'muscle:4'] },
  schule: { title: 'Schultag', desc: 'Stundenplan, Arbeiten und Aufgaben', list: ['hero:12', 'tt:4', 'todo:4', 'exams:4', 'week:8', 'timer:4'] },
  sport: { title: 'Training', desc: 'Körper, Erholung und Essen', list: ['body:4', 'recovery:4', 'food:4', 'muscle:4', 'sleep:4', 'water:4', 'hero:12'] },
  minimal: { title: 'Minimal', desc: 'Nur das Nötigste', list: ['hero:12', 'tt:6', 'food:6'] },
  alles: { title: 'Alles', desc: 'Jedes Modul zum Ausprobieren', list: ['hero:12', 'tt:4', 'food:4', 'quests:4', 'week:12', 'body:4', 'recovery:4', 'exams:4', 'muscle:4', 'todo:4', 'note:4', 'sleep:4', 'water:4', 'timer:4', 'level:4', 'count:4', 'clock:4'] }
};
function fromTemplate(key, data) {
  const out = [];
  for (const s of (TEMPLATES[key] || TEMPLATES.standard).list) { const [type, w] = s.split(':'); out.push({ ...create(type, out, data), w: Number(w) }); }
  return out;
}
/** Neue Kachel. Mehrfach-Module greifen zuerst auf früheren Inhalt zurück, damit kein Text verloren geht. */
function create(type, list, data) {
  const t = TYPES[type];
  let id = type;
  if (t.multi) {
    const used = new Set(list.map(w => w.id));
    const old = Object.keys(data || {}).filter(k => k.startsWith(type + '-') && !used.has(k)).sort()[0];
    let n = 1; while (used.has(type + '-' + n)) n++;
    id = old || type + '-' + n;
  }
  return { id, type, w: t.w, h: t.h || 0 };
}
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const clampW = w => WIDTHS.reduce((b, x) => (Math.abs(x - w) < Math.abs(b - w) ? x : b), 12);
const clampH = h => (h ? Math.min(H_MAX, Math.max(H_MIN, Math.round(h))) : 0);

/** Gespeicherte Anordnung prüfen. Unbekanntes fällt weg, fehlt sie ganz, gilt die Standardvorlage. */
function clean(list) {
  if (!Array.isArray(list)) return fromTemplate('standard');
  const out = [], seen = new Set();
  for (const w of list) {
    if (!isObj(w) || !Object.prototype.hasOwnProperty.call(TYPES, w.type) || out.length >= MAX) continue;
    const id = TYPES[w.type].multi ? (new RegExp('^' + w.type + '-\\d{1,3}$').test(w.id) ? w.id : null) : w.type;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, type: w.type, w: Number.isFinite(w.w) ? clampW(w.w) : TYPES[w.type].w, h: Number.isFinite(w.h) ? clampH(w.h) : TYPES[w.type].h || 0 });
  }
  return out;
}

/** Tatsächliche Breite in Spalten: nie schmaler, als der Inhalt lesbar bleibt. */
function widthFor(w, type, total, gap) {
  const col = (total + gap) / COLS, min = Math.min(TYPES[type].min, total);
  if (total < 560) return COLS;
  for (const s of WIDTHS) if (s >= w && s * col - gap >= min) return s;
  return COLS;
}

/** Anordnen: items = [{ id, w, h, fixed }] (h in Pixeln) → { pos: { id: { x, y, w, h } }, height } (x, w in Spalten). */
function pack(items, gap, slack = 60) {
  const pos = {};
  let top = 0, row = [], sky = new Array(COLS).fill(0), bottom = 0;
  const closeRow = () => {
    // Kacheln bis zur nächsten darunter bzw. bis zum Ende der Reihe strecken, damit Kanten bündig sind
    for (const a of row) {
      let end = bottom;
      for (const b of row) if (b !== a && b.y >= a.y + a.h && b.x < a.x + a.w && a.x < b.x + b.w) end = Math.min(end, b.y - gap);
      const spare = end - (a.y + a.h);
      if (spare > 0 && (!a.fixed || spare <= slack)) a.h = end - a.y;
    }
    for (const a of row) pos[a.id] = { x: a.x, y: a.y, w: a.w, h: a.h };
  };
  const spot = it => {
    let best = null;
    for (let x = 0; x + it.w <= COLS; x++) {
      const y = Math.max(...sky.slice(x, x + it.w));
      if (!best || y < best.y) best = { x, y };
    }
    return best;
  };
  for (const it of items) {
    let s = spot(it);
    const opens = s.y === top, fills = s.y > top && s.y + it.h <= bottom + slack;
    if (row.length && !opens && !fills) {
      closeRow(); top = bottom + gap; row = []; sky = new Array(COLS).fill(top); s = { x: 0, y: top };
    }
    const a = { id: it.id, x: s.x, y: s.y, w: it.w, h: it.h, fixed: !!it.fixed };
    row.push(a);
    for (let c = a.x; c < a.x + a.w; c++) sky[c] = a.y + a.h + gap;
    bottom = Math.max(bottom, a.y + a.h);
  }
  if (row.length) closeRow();
  return { pos, height: bottom };
}

/** Kachel an eine neue Stelle setzen (neue Liste). */
function move(list, id, index) {
  const from = list.findIndex(w => w.id === id);
  if (from < 0) return list;
  const out = list.slice(), [w] = out.splice(from, 1);
  out.splice(Math.max(0, Math.min(out.length, index)), 0, w);
  return out;
}
function stepWidth(w, dir) { const i = WIDTHS.indexOf(clampW(w)); return WIDTHS[Math.max(0, Math.min(WIDTHS.length - 1, i + dir))]; }

const api = { COLS, MAX, UNIT, WIDTHS, WIDTH_NAMES, TYPES, CATS, TEMPLATES, fromTemplate, create, clean, clampW, clampH, widthFor, pack, move, stepWidth };
root.DF = root.DF || {};
root.DF.layout = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
