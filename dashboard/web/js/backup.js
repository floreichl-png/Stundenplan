/* DayFlow · Sicherungen. Eine Gesamtsicherung enthält den DayFlow-Zustand und FoodFlow.
   Eingelesen wird außerdem eine reine FoodFlow-Sicherung (aus der Web-App). Alles wird vor dem
   Einspielen mit den eigenen Prüfungen (store.migrate, FF.migrate) repariert. Ohne DOM, testbar. */
(function (root) {
'use strict';

const req = name => (typeof require === 'function' ? require('./' + name + '.js') : null);
const store = () => (root.DF && root.DF.store) || req('store');
const FOOD_KEY = 'foodflow-v2';
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);

/** Gesamtsicherung als Objekt (zum Speichern als JSON). */
function make(df, foodRaw, now) {
  return { app: 'DayFlow', format: 1, exported: (now || new Date()).toISOString(), dayflow: df, foodflow: foodRaw || null };
}

function migrateFood(FF, v) {
  try { return { ok: true, value: FF.migrate(JSON.parse(JSON.stringify(v))) }; }
  catch (e) { return { ok: false, message: 'FoodFlow-Teil: ' + ((e && e.message) || 'nicht lesbar.') }; }
}

/** Datei prüfen → { ok, kind: 'dayflow' | 'foodflow', dayflow, foodflow, message } */
function parse(text, FF) {
  let v;
  try { v = JSON.parse(text); } catch (e) { return { ok: false, message: 'Die Datei ist keine gültige Sicherung (kein JSON).' }; }
  if (isObj(v) && v.app === 'DayFlow') {
    const dayflow = store().migrate(v.dayflow);
    let foodflow = null;
    if (v.foodflow != null) {
      const f = migrateFood(FF, v.foodflow);
      if (!f.ok) return { ok: false, message: f.message };
      foodflow = f.value;
    }
    return { ok: true, kind: 'dayflow', dayflow, foodflow, message: 'DayFlow-Sicherung' };
  }
  try {
    return { ok: true, kind: 'foodflow', dayflow: null, foodflow: FF.migrate(v), message: 'FoodFlow-Sicherung' };
  } catch (e) {
    return { ok: false, message: (e && e.message) || 'Das ist keine FoodFlow-Sicherung.' };
  }
}

/** Geprüfte Sicherung einspielen. FoodFlow wird nur ersetzt, wenn die Sicherung FoodFlow enthält. */
function apply(storage, parsed) {
  if (!parsed || !parsed.ok) return { ok: false, message: (parsed && parsed.message) || 'Nichts zum Einspielen.' };
  try {
    if (parsed.dayflow) storage.setItem(store().KEY, JSON.stringify(parsed.dayflow));
    if (parsed.foodflow) storage.setItem(FOOD_KEY, JSON.stringify(parsed.foodflow));
  } catch (e) {
    return { ok: false, message: 'Speichern fehlgeschlagen – der Speicher ist voll.' };
  }
  return { ok: true, message: parsed.kind === 'dayflow' ? 'Sicherung wiederhergestellt.' : 'FoodFlow-Sicherung übernommen.' };
}

/** Noch gar nichts gespeichert? (dann lohnt sich das automatische Wiederherstellen) */
function isEmpty(storage) {
  try { return !storage.getItem(store().KEY) && !storage.getItem(FOOD_KEY); } catch (e) { return false; }
}

const api = { make, parse, apply, isEmpty };
root.DF = root.DF || {};
root.DF.backup = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
