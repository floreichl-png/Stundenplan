/* DayFlow · Anbindung an FoodFlow. Nutzt ausschließlich FoodFlows eigene Logik (FF = core.js).
   Geschrieben wird nur, was FoodFlow selbst genauso schreibt (abgehakte Mahlzeit, Design),
   und zwar in den gespeicherten Rohzustand – so bleiben auch unbekannte Felder erhalten. */
(function (root) {
'use strict';

const KEY = 'foodflow-v2';
const SKINS = ['original', 'coast', 'berry'];

function readRaw(storage) {
  try { const t = storage.getItem(KEY); const v = t ? JSON.parse(t) : null; return v && typeof v === 'object' && !Array.isArray(v) ? v : null; }
  catch (e) { return null; }
}
function writeRaw(storage, raw) {
  try { storage.setItem(KEY, JSON.stringify(raw)); return true; } catch (e) { return false; }
}

/** FoodFlow-Zustand lesen → { raw, state, catalog, byId, imap } oder null (nicht eingerichtet / unlesbar). */
function read(storage, FF) {
  const raw = readRaw(storage);
  if (!raw) return null;
  let state;
  try { state = FF.migrate(JSON.parse(JSON.stringify(raw))); } catch (e) { return null; }
  const catalog = FF.buildCatalog(state);
  return { raw, state, catalog, byId: new Map(catalog.map(r => [r.id, r])), imap: FF.ingMap(state) };
}

/** Ein Tag aus Sicht des Dashboards: Mahlzeiten mit Haken, Ziele, Summen. */
function day(food, FF, key) {
  const s = food.state, d = FF.peekDay(s, key);
  const out = { training: FF.isTraining(s, key), excluded: !!d.excluded, goals: FF.goals(s, key), totals: FF.dayTotals(s, food.byId, key, food.imap), meals: [] };
  if (d.excluded) return out;
  for (const k of FF.MEAL_KEYS) {
    if (!FF.slotOn(s, key, k)) continue;
    const res = FF.resolve(s, food.byId, key, k), e = s.eaten[key + ':' + k];
    const r = e ? food.byId.get(e.id) || null : res.recipe;
    if (!r && !e) {
      if (FF.WORKOUT_KEYS.includes(k)) continue; // Pre-/Post-Workout nur zeigen, wenn belegt
      out.meals.push({ k, label: FF.MEALS[k], name: null, emoji: '', portions: res.meal.portions, kcal: null, protein: null, eaten: false, recipeId: null, empty: true, prep: false });
      continue;
    }
    const portions = e ? e.portions : res.meal.portions;
    const n = r ? FF.nutrition(s, r, portions, food.imap) : [null, null, null, null];
    out.meals.push({
      k, label: FF.MEALS[k], name: e ? e.name : r.name, emoji: (e && e.emoji) || (r && r.emoji) || '🍽️', portions,
      kcal: n[0], protein: n[1], eaten: !!e, recipeId: r ? r.id : (e && e.id) || null, empty: false, prep: !!res.prep
    });
  }
  return out;
}

/** Abhaken bzw. Haken zurücknehmen – exakt wie FoodFlows Aktion „eat“. Gibt den neuen Zustand zurück. */
function toggleEaten(storage, FF, key, k) {
  const food = read(storage, FF);
  if (!food) return false;
  const raw = food.raw, id = key + ':' + k;
  if (!raw.eaten || typeof raw.eaten !== 'object' || Array.isArray(raw.eaten)) raw.eaten = {};
  if (raw.eaten[id]) { delete raw.eaten[id]; writeRaw(storage, raw); return false; }
  if (!FF.slotOn(food.state, key, k)) return false;
  const res = FF.resolve(food.state, food.byId, key, k), r = res.recipe;
  if (!r) return false;
  raw.eaten[id] = { name: r.name, portions: res.meal.portions, id: r.id, emoji: r.emoji || '' };
  return writeRaw(storage, raw);
}

/** Wie viele Hauptmahlzeiten (Frühstück nur Mo–Fr, Mittag, Abend) sind für einen Tag geplant? */
function planStatus(food, FF, key) {
  const s = food.state, d = FF.peekDay(s, key);
  if (d.excluded) return { planned: 0, total: 0 };
  let planned = 0, total = 0;
  for (const k of ['b', 'm', 'a']) {
    if (!FF.slotOn(s, key, k)) continue;
    if (k === 'b' && FF.weekday(key) >= 5) continue; // Wochenendfrühstück wählt man selbst
    total++;
    if (FF.resolve(s, food.byId, key, k).recipe || s.eaten[key + ':' + k]) planned++;
  }
  return { planned, total };
}

function cleanTheme(t) {
  t = t || {};
  return { skin: SKINS.includes(t.skin) ? t.skin : 'original', mode: t.mode === 'light' ? 'light' : 'dark' };
}
/** Gemeinsames Design: steht in FoodFlow (skin, mode); ohne FoodFlow gilt der Ersatz. */
function theme(storage, fallback) {
  const raw = readRaw(storage);
  return raw ? cleanTheme(raw) : cleanTheme(fallback);
}
function setTheme(storage, skin, mode) {
  const raw = readRaw(storage);
  if (!raw) return false;
  const t = cleanTheme({ skin, mode });
  raw.skin = t.skin; raw.mode = t.mode;
  return writeRaw(storage, raw);
}

/** FoodFlow-Sicherung (JSON aus „Datensicherung → Exportieren“) übernehmen. */
function importBackup(storage, FF, text) {
  let v;
  try { v = JSON.parse(text); } catch (e) { return { ok: false, message: 'Die Datei ist keine gültige Sicherung (kein JSON).' }; }
  try {
    const s = FF.migrate(v);
    if (!writeRaw(storage, s)) return { ok: false, message: 'Speichern fehlgeschlagen – der Speicher ist voll.' };
    return { ok: true, message: 'FoodFlow-Sicherung übernommen.' };
  } catch (e) {
    return { ok: false, message: (e && e.message) || 'Import fehlgeschlagen.' };
  }
}

const api = { KEY, read, day, toggleEaten, planStatus, theme, setTheme, importBackup };
root.DF = root.DF || {};
root.DF.food = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
