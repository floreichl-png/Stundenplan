/* FoodFlow 9.3 · Barcode-Produkte: Prüfziffer, Open-Food-Facts-Auswertung, Plausibilität, Zuordnung.
   Reines JavaScript ohne DOM, damit es in Tests (Node oder Browser) läuft. Kamera und Netz stecken in app.js. */
(function (root) {
'use strict';

const OFF_API = 'https://world.openfoodfacts.org/api/v3.5/product/';
const OFF_FIELDS = 'code,product_name,product_name_de,generic_name,generic_name_de,brands,quantity,product_quantity,product_quantity_unit,serving_size,serving_quantity,serving_quantity_unit,nutrition_data_per,nutrition,nutriments,categories_tags,image_front_small_url';
const NUT_KEYS = ['kcal', 'p', 'c', 'f'];
const EXTRA_KEYS = ['fiber', 'sugar', 'salt'];
const OFF_NAMES = { p: 'proteins', c: 'carbohydrates', f: 'fat', fiber: 'fiber', sugar: 'sugars', salt: 'salt' };
const LABELS = { kcal: 'Energie', p: 'Protein', c: 'Kohlenhydrate', f: 'Fett', fiber: 'Ballaststoffe', sugar: 'Zucker', salt: 'Salz' };
const KJ_PER_KCAL = 4.184;

/* ---------- Barcode ---------- */
function checkDigit(body) { let s = 0; for (let i = 0; i < body.length; i++) s += Number(body[body.length - 1 - i]) * (i % 2 === 0 ? 3 : 1); return (10 - s % 10) % 10; }
/** Prüfziffer gültig? (EAN-8, EAN-13, GTIN-14) */
function validCheck(code) { return checkDigit(code.slice(0, -1)) === Number(code[code.length - 1]); }
/**
 * Waagen-/Preisetiketten (EAN-13 mit 2 vorne, z. B. Frischfleisch an der Theke oder abgepackt):
 * Ziffern 8–12 enthalten Preis oder Gewicht und ändern sich je Packung. Für die Wiedererkennung
 * zählt nur die Artikelnummer (Ziffern 1–7), der Rest wird auf 0 gesetzt.
 */
function instoreKey(code) { const body = code.slice(0, 7) + '00000'; return body + checkDigit(body); }
/** GS1-Inhalt (DataBar, GS1-128): GTIN aus (01) und Gewicht aus (310x) lesen. */
function parseGS1(raw) {
  const s = String(raw).replace(/^\][A-Za-z]\d/, '').replace(/\u001d/g, '|');
  let gtin = null, rest = '';
  const hri = s.match(/\(01\)\s*(\d{14})/);
  if (hri) { gtin = hri[1]; rest = s; }
  else { const plain = s.replace(/[^\d|]/g, ''); if (/^01\d{14}/.test(plain)) { gtin = plain.slice(2, 16); rest = plain.slice(16); } }
  if (!gtin) return null;
  let kg = null; const w = rest.match(/\(310(\d)\)\s*(\d{6})/) || rest.match(/^\|?310(\d)(\d{6})/);
  if (w) kg = Number(w[2]) / 10 ** Number(w[1]);
  return { gtin, kg };
}
/**
 * Erkannte Rohdaten → { code, kind, kg }. kind: 'ean' (normal), 'instore' (Waagen-Etikett, Preis/Gewicht entfernt),
 * 'gs1' (DataBar/GS1-128). code ist die feste Produktkennung (8, 13 oder 14 Stellen). null = ungültig.
 */
function readCode(raw) {
  const str = String(raw == null ? '' : raw).trim();
  let kind = 'ean', kg = null, d = str.replace(/[\s-]/g, '');
  if (/\(01\)|^\][A-Za-z]\d|\u001d/.test(str) || (/^01\d{14}/.test(d) && d.length >= 16)) {
    const g = parseGS1(str); if (!g) return null; d = g.gtin; kg = g.kg; kind = 'gs1';
  }
  if (!/^\d+$/.test(d)) return null;
  if (d.length === 12) d = '0' + d; // UPC-A
  if (d.length === 14) { if (!validCheck(d)) return null; if (d[0] === '0') d = d.slice(1); }
  if (![8, 13, 14].includes(d.length) || /^0+$/.test(d) || !validCheck(d)) return null;
  const full = d, format = d.length === 8 ? 'EAN-8' : d.length === 13 ? 'EAN-13' : 'GTIN-14';
  if (d.length === 13 && d[0] === '2') { d = instoreKey(d); kind = kind === 'gs1' ? 'gs1' : 'instore'; }
  return { code: d, kind, kg, raw: str.slice(0, 80), full, format: kind === 'gs1' ? 'GS1 DataBar / GS1-128 → ' + format : format };
}
/** Normalisiert auf die feste Produktkennung (siehe readCode). Gibt null bei ungültiger Nummer. */
function normalize(raw) { const r = readCode(raw); return r ? r.code : null; }
function productId(code) { return 'bc-' + code; }
function productUrl(code) { return 'https://world.openfoodfacts.org/product/' + code; }
function lookupUrl(code) { return OFF_API + code + '?fields=' + OFF_FIELDS; }

/* ---------- Hilfen ---------- */
function n(v) { if (v == null || v === '') return null; const x = Number(typeof v === 'string' ? v.replace(',', '.') : v); return Number.isFinite(x) ? x : null; }
function round(v, d = 1) { if (v == null) return null; const f = 10 ** d; return Math.round(v * f) / f; }
function text(v, max) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''; }
function unitOf(u) { u = String(u || '').toLowerCase().trim(); return u === 'g' || u === 'kg' ? 'g' : u === 'ml' || u === 'l' || u === 'cl' || u === 'dl' ? 'ml' : null; }
function toBase(q, u) { const f = { g: 1, kg: 1000, ml: 1, cl: 10, dl: 100, l: 1000 }[String(u || '').toLowerCase()]; return q != null && f ? q * f : null; }
/** „500 g“, „1,5 l“, „6 x 125 g“ → { qty, unit } in g bzw. ml (bei Mehrfachpackungen die Gesamtmenge). */
function parseQuantity(s) {
  const m = String(s || '').toLowerCase().replace(',', '.').match(/(?:(\d+)\s*[x×]\s*)?(\d+(?:\.\d+)?)\s*(kg|g|ml|cl|dl|l)\b/);
  if (!m) return null;
  const qty = toBase(Number(m[2]) * (m[1] ? Number(m[1]) : 1), m[3]);
  return qty ? { qty: round(qty, 1), unit: unitOf(m[3]) } : null;
}

/* ---------- Nährwerte aus Open Food Facts ---------- */
/** Liest ein Nährwert-Set (neue Struktur ab API 3.5). Energie: kcal direkt, sonst kJ ÷ 4,184. Fehlende Werte bleiben null. */
function readSet(nutrients) {
  const get = k => { const x = nutrients && nutrients[k]; if (!x || typeof x !== 'object') return null; const v = n(x.value); if (v == null) return null; const u = String(x.unit || 'g').toLowerCase(); return u === 'mg' ? v / 1000 : u === 'µg' || u === 'mcg' ? v / 1e6 : v; };
  const kcalRaw = nutrients && nutrients['energy-kcal'] ? n(nutrients['energy-kcal'].value) : null;
  const kj = nutrients && nutrients['energy-kj'] ? n(nutrients['energy-kj'].value) : nutrients && nutrients.energy && String(nutrients.energy.unit).toLowerCase() === 'kj' ? n(nutrients.energy.value) : null;
  const out = { kcal: kcalRaw != null ? kcalRaw : kj != null ? kj / KJ_PER_KCAL : null, kcalFromKj: kcalRaw == null && kj != null, kj };
  for (const k of ['p', 'c', 'f', ...EXTRA_KEYS]) out[k] = get(OFF_NAMES[k]);
  return out;
}
/** Alte Struktur (nutriments mit _100g / _serving). */
function readLegacy(nm, suffix) {
  const get = k => n(nm[k + suffix]);
  const kcalRaw = get('energy-kcal'), kj = get('energy-kj') != null ? get('energy-kj') : (String(nm.energy_unit || '').toLowerCase() === 'kj' || suffix ? get('energy') : null);
  const out = { kcal: kcalRaw != null ? kcalRaw : kj != null ? kj / KJ_PER_KCAL : null, kcalFromKj: kcalRaw == null && kj != null, kj };
  for (const k of ['p', 'c', 'f', ...EXTRA_KEYS]) out[k] = get(OFF_NAMES[k]);
  return out;
}
function hasValues(v) { return v && [...NUT_KEYS, ...EXTRA_KEYS].some(k => v[k] != null); }
function scale(v, factor) { const o = { ...v }; for (const k of [...NUT_KEYS, ...EXTRA_KEYS]) o[k] = v[k] == null ? null : v[k] * factor; if (o.kj != null) o.kj *= factor; return o; }
function differs(a, b) { return NUT_KEYS.some(k => a[k] != null && b[k] != null && Math.abs(a[k] - b[k]) > Math.max(k === 'kcal' ? 8 : 1, Math.abs(a[k]) * 0.08)); }

/**
 * Wählt den Bezug (100 g / 100 ml) und die Werte. Rechnet nur innerhalb derselben Einheit um
 * (z. B. Portion 30 g → 100 g), nie zwischen g, ml und Stück.
 */
function pickNutrition(p) {
  const checks = [];
  const packUnit = unitOf(p.product_quantity_unit) || (parseQuantity(p.quantity) || {}).unit || null;
  const servQty = n(p.serving_quantity), servUnit = unitOf(p.serving_quantity_unit) || (parseQuantity(p.serving_size) || {}).unit || null;
  const sets = { '100g': null, '100ml': null, serving: null };
  const input = p.nutrition && Array.isArray(p.nutrition.input_sets) ? p.nutrition.input_sets : null;
  if (input) {
    const rank = s => ({ packaging: 0, manufacturer: 1, database: 2 })[s.source] != null ? ({ packaging: 0, manufacturer: 1, database: 2 })[s.source] : 3;
    const usable = input.filter(s => s && s.source !== 'estimate' && (s.preparation || 'as_sold') === 'as_sold' && s.nutrients).sort((a, b) => rank(a) - rank(b));
    for (const s of usable) {
      const per = s.per === '100g' || s.per === '100ml' || s.per === 'serving' ? s.per : null;
      if (!per) continue;
      const v = readSet(s.nutrients); if (!hasValues(v)) continue;
      v.perQty = n(s.per_quantity); v.perUnit = unitOf(s.per_unit);
      // Mehrere Quellen (Verpackung, Hersteller …): die erste plausible gewinnt, sonst die erste überhaupt
      const okNow = per === 'serving' || !plausibility(v).length;
      if (!sets[per]) { sets[per] = v; v.plausible = okNow; }
      else if (!sets[per].plausible && okNow) { v.plausible = true; v.replaced = true; sets[per] = v; }
    }
  } else if (p.nutriments && typeof p.nutriments === 'object') {
    const v100 = readLegacy(p.nutriments, '_100g');
    if (hasValues(v100)) sets['100g'] = Object.assign(v100, { legacy: true }); // „_100g“ heißt dort 100 g oder 100 ml – siehe Prüfung unten
    const vs = readLegacy(p.nutriments, '_serving');
    if (hasValues(vs)) sets.serving = Object.assign(vs, { perQty: servQty, perUnit: servUnit });
  }
  let ref = null, values = null;
  const g = sets['100g'], ml = sets['100ml'];
  if (g && ml) {
    ref = packUnit === 'g' ? 'g' : 'ml'; values = ref === 'g' ? g : ml;
    if (differs(g, ml)) checks.push('Die Datenbank enthält unterschiedliche Werte je 100 g und je 100 ml. Bitte mit der Verpackung vergleichen.');
  } else if (ml) { ref = 'ml'; values = ml; if (packUnit === 'g') checks.push('Werte sind je 100 ml angegeben, die Packungsgröße aber in Gramm. Bitte Bezugsgröße prüfen.'); }
  else if (g) {
    ref = 'g'; values = g;
    if (packUnit === 'ml') {
      if (g.legacy) { ref = 'ml'; checks.push('Bei Getränken speichert Open Food Facts Werte oft „je 100 g“, gemeint ist meist 100 ml. Bitte Bezugsgröße prüfen.'); }
      else checks.push('Werte sind je 100 g angegeben, die Packungsgröße aber in Millilitern. Bitte Bezugsgröße prüfen.');
    }
  } else if (sets.serving) {
    const s = sets.serving, q = s.perQty != null ? s.perQty : servQty, u = s.perUnit || servUnit;
    if (q && u) { ref = u; values = scale(s, 100 / q); values.fromServing = { qty: q, unit: u }; }
    else checks.push('Nur Werte je Portion ohne Gramm- oder Milliliterangabe vorhanden. Bitte Werte je 100 g oder 100 ml eintragen.');
  }
  return { ref, values, checks, packUnit };
}

/** Plausibilität je 100 g/ml. Gibt deutsche Hinweise zurück (leer = unauffällig). */
function plausibility(v) {
  const out = []; if (!v) return out;
  const val = k => v[k] == null ? null : Number(v[k]);
  if (val('kcal') != null && (val('kcal') < 0 || val('kcal') > 905)) out.push(`Energie ${round(val('kcal'))} kcal je 100 ist unmöglich (höchstens ca. 900 kcal).`);
  for (const k of ['p', 'c', 'f', 'fiber', 'sugar', 'salt']) if (val(k) != null && (val(k) < 0 || val(k) > 100)) out.push(`${LABELS[k]} ${round(val(k))} g je 100 ist unmöglich.`);
  const sum = ['p', 'c', 'f'].reduce((a, k) => a + (val(k) || 0), 0) + (val('fiber') || 0);
  if (sum > 105) out.push(`Protein, Kohlenhydrate, Fett und Ballaststoffe ergeben zusammen ${round(sum)} g je 100.`);
  if (val('sugar') != null && val('c') != null && val('sugar') > val('c') + 0.5) out.push('Zucker ist größer als die Kohlenhydrate.');
  if (val('kcal') != null && val('p') != null && val('c') != null && val('f') != null) {
    const est = 4 * val('p') + 4 * val('c') + 9 * val('f') + 2 * (val('fiber') || 0);
    if (Math.abs(est - val('kcal')) > Math.max(40, 0.25 * Math.max(est, val('kcal')))) out.push(`Energie (${round(val('kcal'))} kcal) passt nicht zu den Makros (≈ ${round(est)} kcal).`);
  }
  return out;
}

/* ---------- Kategorie und Zuordnung ---------- */
// [OFF-Kategorie-Muster, FoodFlow-Zutat (Name), Kategorie]
const TAG_MAP = [
  [/rice-noodles/, 'Reisnudeln', 'Getreide'], [/glass-noodles|vermicelli/, 'Glasnudeln', 'Getreide'], [/egg-noodles/, 'Eiernudeln', 'Getreide'],
  [/gnocchi/, 'Gnocchi', 'Getreide'], [/wholemeal-pasta|whole-wheat-pasta/, 'Vollkornnudeln', 'Getreide'], [/pastas|spaghetti|penne|fusilli|noodles/, 'Nudeln', 'Getreide'],
  [/basmati/, 'Basmatireis', 'Getreide'], [/jasmine/, 'Jasminreis', 'Getreide'], [/brown-rice/, 'Vollkornreis', 'Getreide'], [/(^|:)rices?$|long-grain-rice|white-rice/, 'Reis', 'Getreide'],
  [/rolled-oats|oat-flakes|oatmeal/, 'Haferflocken', 'Getreide'], [/couscous/, 'Couscous', 'Getreide'], [/bulgur/, 'Bulgur', 'Getreide'], [/quinoa/, 'Quinoa', 'Getreide'],
  [/tortilla|wraps/, 'Tortilla', 'Getreide'], [/crispbread/, 'Knäckebrot', 'Getreide'], [/rye-bread/, 'Roggenbrot', 'Getreide'], [/(^|:)breads$/, 'Brot', 'Getreide'],
  [/skyr/, 'Skyr', 'Milchprodukte'], [/quark/, 'Magerquark', 'Milchprodukte'], [/cottage-cheese/, 'Hüttenkäse', 'Milchprodukte'], [/mozzarella/, 'Mozzarella', 'Milchprodukte'],
  [/feta/, 'Feta', 'Milchprodukte'], [/parmigiano|parmesan|grana-padano/, 'Parmesan', 'Milchprodukte'], [/gouda/, 'Gouda', 'Milchprodukte'],
  [/plant-based-milk|oat-milk|soy-milk|almond-milk/, null, 'Sonstiges'], [/(^|:)yogurts$|natural-yogurts/, 'Joghurt', 'Milchprodukte'], [/(^|:)milks$|whole-milks|semi-skimmed-milks|skimmed-milks/, 'Milch', 'Milchprodukte'],
  [/(^|:)butters$/, 'Butter', 'Fettquellen'], [/olive-oils/, 'Olivenöl', 'Vorrat'], [/rapeseed-oils|canola-oils/, 'Rapsöl', 'Fettquellen'], [/coconut-milks/, 'Kokosmilch', 'Fettquellen'],
  [/peanut-butters/, 'Erdnussmus', 'Vorrat'], [/almond-butters/, 'Mandelmus', 'Fettquellen'], [/tahini/, 'Tahin', 'Fettquellen'],
  [/minced|ground-beef|ground-meat|hackfleisch/, 'Hackfleisch', 'Protein'], [/minced|ground-beef|hackfleisch/, 'Rinderhackfleisch', 'Protein'], [/minced|ground-beef|hackfleisch/, 'Rinderhack', 'Protein'],
  [/chicken-breasts|chicken-fillets|(^|:)chickens?$|chicken-meat/, 'Hähnchen', 'Protein'], [/turkey/, 'Putenbrust', 'Protein'], [/salmons?/, 'Lachs', 'Protein'],
  [/(^|:)cods?$|cod-fillets/, 'Kabeljau', 'Protein'], [/shrimps|prawns/, 'Garnelen', 'Protein'], [/(^|:)eggs$|chicken-eggs/, 'Eier', 'Protein'], [/tofu/, 'Tofu', 'Protein'],
  [/tempeh/, 'Tempeh', 'Protein'], [/chickpeas/, 'Kichererbsen', 'Protein'], [/kidney-beans/, 'Kidneybohnen', 'Protein'], [/lentils/, 'Linsen', 'Protein'],
  [/sweet-corn|(^|:)corn$/, 'Mais', 'Gemüse'], [/crushed-tomatoes|canned-tomatoes|chopped-tomatoes|tomato-passata|(^|:)tomatoes$/, 'Tomaten', 'Gemüse'],
  [/(^|:)bananas$/, 'Banane', 'Obst'], [/(^|:)apples$/, 'Apfel', 'Obst'], [/spinach/, 'Spinat', 'Gemüse'], [/broccoli/, 'Brokkoli', 'Gemüse'], [/(^|:)potatoes$/, 'Kartoffeln', 'Gemüse']
];
const CAT_MAP = [
  [/beverages|drinks|waters/, 'Sonstiges'], [/dairies|cheeses|yogurts|milks/, 'Milchprodukte'], [/meats|poultry|fishes|seafood|(^|:)eggs|tofu|legumes|pulses/, 'Protein'],
  [/fats|(^|:)oils|nuts|seeds/, 'Fettquellen'], [/cereals-and-potatoes|pastas|breads|rices|cereals|flours/, 'Getreide'], [/fruits/, 'Obst'], [/vegetables/, 'Gemüse'],
  [/snacks|biscuits|chocolates|confectioneries|desserts|sweets/, 'Snacks'], [/spices|herbs|condiments|seasonings/, 'Gewürze'], [/sauces|groceries|canned/, 'Vorrat']
];
const CAT_EMOJI = { Gemüse: '🥬', Obst: '🍎', Protein: '🍗', Getreide: '🌾', Milchprodukte: '🥛', Fettquellen: '🌰', Vorrat: '🥫', Gewürze: '🌿', Snacks: '🍪', Sonstiges: '🛒' };
function lower(s) { return String(s || '').toLocaleLowerCase('de').normalize('NFC'); }
/** Wörter eines Namens; Bindestrich-Komposita bleiben ein Wort („Dinkel-Vollkornmehl“ → „dinkelvollkornmehl“). */
function wordsOf(s) { return lower(s).replace(/(\p{L})-(\p{L})/gu, '$1$2').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }
/**
 * Verarbeitungsform im Produktnamen (Mehl, Flocken, Saft, Öl …). Ein „Dinkelmehl“ ist kein „Dinkel“:
 * Steckt eine solche Form im Produktnamen, aber nicht im Namen der Zutat, passen beide nicht zusammen.
 */
const FORM_RE = /(mehl|grieß|griess|flocken|nudeln|pasta|brot|brötchen|saft|öl|mus|sauce|soße|chips|riegel|drink|getränk|creme|aufstrich|pulver|stärke|kleie|schrot|waffeln?|kekse?|müsli|gebäck|sirup|essig|paste|knödel|klöße|puffer|bratlinge?)$/;
function formConflict(genericName, productName) {
  const g = wordsOf(genericName).split(' '), last = g[g.length - 1] || '';
  const gForm = (last.match(FORM_RE) || [])[1] || '';
  return wordsOf(productName).split(' ').some(w => { if (g.includes(w)) return false; const m = w.match(FORM_RE); return !!m && m[1] !== gForm && w.length > m[1].length; });
}
/** Generische (nicht gescannte) Zutat für ein Produkt finden: zuerst über die OFF-Kategorie, dann über den ganzen Namen. */
function matchGeneric(ingredients, prod) {
  const generic = ingredients.filter(i => !i.product);
  const byName = new Map(generic.map(i => [lower(i.name).replace(/:$/, ''), i]));
  const full = prod.name + ' ' + (prod.generic || '');
  const tags = (prod.categories || []).slice().reverse(); // spezifischste Kategorie zuerst
  for (const t of tags) for (const [re, name] of TAG_MAP) if (name && re.test(t)) { const hit = byName.get(lower(name)); if (hit && !formConflict(hit.name, prod.name || '')) return hit; }
  const words = wordsOf(full);
  if (!words) return null;
  let best = null, bestScore = 0;
  for (const i of generic) {
    const nm = wordsOf(i.name); if (nm.length < 4) continue;
    if (!(' ' + words + ' ').includes(' ' + nm + ' ')) continue; // nur ganze Wörter: „Dinkelmehl“ ist nicht „Dinkel“
    if (formConflict(i.name, prod.name || '')) continue;
    const score = 100 + nm.length;
    if (score > bestScore) { best = i; bestScore = score; }
  }
  return best;
}
function suggestCategory(tags, parent) {
  if (parent && parent.category) return parent.category;
  const list = (tags || []).slice().reverse();
  for (const t of list) for (const [re, , cat] of TAG_MAP) if (re.test(t)) return cat;
  for (const t of list) for (const [re, cat] of CAT_MAP) if (re.test(t)) return cat;
  return 'Sonstiges';
}

/* ---------- Auswertung einer Open-Food-Facts-Antwort ---------- */
/**
 * json: Antwort von /api/v3.5/product/<code>. Ergebnis:
 *  { status: 'found', product } | { status: 'notfound' } | { status: 'error', message }
 * product = { barcode, name, brand, generic, quantity, pack, image, categories, ref, nutrition[4], extra{}, kcalFromKj, fromServing, checks[] }
 */
function parseOFF(json, code) {
  if (!json || typeof json !== 'object') return { status: 'error', message: 'Unerwartete Antwort der Produktdatenbank.' };
  const notFound = json.status === 'failure' && json.result && json.result.id === 'product_not_found';
  if (notFound || json.status === 0 || !json.product) return notFound || json.status === 0 ? { status: 'notfound' } : { status: 'error', message: 'Unerwartete Antwort der Produktdatenbank.' };
  const p = json.product;
  const name = text(p.product_name_de, 80) || text(p.product_name, 80) || text(p.generic_name_de, 80) || text(p.generic_name, 80);
  const brand = text(String(p.brands || '').split(',')[0], 60);
  const image = typeof p.image_front_small_url === 'string' && /^https:\/\/images\.openfoodfacts\.(org|net)\/[\w./-]+\.(jpg|png|webp)$/i.test(p.image_front_small_url) ? p.image_front_small_url : '';
  const categories = Array.isArray(p.categories_tags) ? p.categories_tags.filter(t => typeof t === 'string').slice(0, 40) : [];
  const pick = pickNutrition(p);
  const v = pick.values;
  const nutrition = NUT_KEYS.map(k => v && v[k] != null ? round(v[k], 1) : null);
  const extra = {}; for (const k of EXTRA_KEYS) extra[k] = v && v[k] != null ? round(v[k], 2) : null;
  const checks = pick.checks.slice();
  if (v && v.replaced) checks.push('Open Food Facts enthält widersprüchliche Nährwertangaben; die plausibleren Herstellerangaben wurden gewählt. Bitte kurz mit der Verpackung vergleichen.');
  if (!name) checks.push('Kein Produktname in der Datenbank. Bitte Namen eintragen.');
  const ref = pick.ref ? { qty: 100, unit: pick.ref } : null;
  if (!ref && !pick.checks.length) checks.push('Keine Nährwerte in der Datenbank. Werte bleiben unbekannt, bis du sie ergänzt.');
  for (const c of plausibility({ kcal: nutrition[0], p: nutrition[1], c: nutrition[2], f: nutrition[3], ...extra })) checks.push(c);
  const pack = parseQuantity(p.quantity) || (n(p.product_quantity) && unitOf(p.product_quantity_unit) ? { qty: n(p.product_quantity), unit: unitOf(p.product_quantity_unit) } : null);
  return { status: 'found', product: {
    barcode: code, name, brand, generic: text(p.generic_name_de, 80) || text(p.generic_name, 80), quantity: text(p.quantity, 40), pack, image, categories,
    ref, nutrition, extra, kcalFromKj: !!(v && v.kcalFromKj), fromServing: v && v.fromServing ? v.fromServing : null, servingSize: text(p.serving_size, 40),
    missing: ref ? NUT_KEYS.filter((k, j) => nutrition[j] == null).map(k => LABELS[k]) : [], checks
  } };
}

/** Baut die FoodFlow-Zutat für ein Produkt. Status „Mag ich“, Barcode als eindeutige ID. */
function toIngredient(prod, opts) {
  const o = opts || {};
  const parent = o.parent || null;
  const category = o.category || suggestCategory(prod.categories, parent);
  return {
    id: productId(prod.barcode), name: (prod.name || 'Produkt ' + prod.barcode).slice(0, 60), category,
    emoji: (parent && parent.emoji) || CAT_EMOJI[category] || '🛒', nutrition: prod.nutrition.slice(0, 4), status: o.status || 'like',
    ...(parent ? { parent: parent.id } : {}),
    product: {
      barcode: prod.barcode, brand: prod.brand || '', quantity: prod.quantity || '', ref: prod.ref || { qty: 100, unit: 'g' }, refKnown: !!prod.ref,
      extra: { ...prod.extra }, image: prod.image || '', source: o.manual ? 'Eigene Eingabe' : 'Open Food Facts', url: o.manual ? '' : productUrl(prod.barcode),
      fetched: o.date || '', edited: false, manual: !!o.manual, checks: (prod.checks || []).slice(0, 12)
    }
  };
}

/** Bereinigt ein Produkt aus Speicher/Import. Gibt das product-Objekt oder null zurück. */
function sanitizeProduct(p, id) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
  const raw = String(p.barcode || ''), code = /^\d{8,14}$/.test(raw) && validCheck(raw) ? raw : null;
  if (!code || (id && productId(code) !== id)) return null; // id = null: zusammengeführte Scan-Daten an einer Zutat
  const unit = p.ref && (p.ref.unit === 'ml' || p.ref.unit === 'g') ? p.ref.unit : 'g';
  const extra = {}; for (const k of EXTRA_KEYS) { const v = p.extra ? n(p.extra[k]) : null; extra[k] = v == null ? null : Math.min(100, Math.max(0, v)); }
  const image = typeof p.image === 'string' && /^https:\/\/images\.openfoodfacts\.(org|net)\/[\w./-]+\.(jpg|png|webp)$/i.test(p.image) ? p.image : '';
  return {
    barcode: code, brand: text(p.brand, 60), quantity: text(p.quantity, 40), ref: { qty: 100, unit }, refKnown: p.refKnown !== false,
    extra, image, source: p.manual ? 'Eigene Eingabe' : 'Open Food Facts', url: p.manual ? '' : productUrl(code),
    fetched: /^\d{4}-\d{2}-\d{2}$/.test(p.fetched) ? p.fetched : '', edited: p.edited === true, manual: p.manual === true,
    checks: Array.isArray(p.checks) ? p.checks.filter(x => typeof x === 'string').map(x => x.slice(0, 200)).slice(0, 12) : []
  };
}
/** Nährwerte eines Produkts: null bleibt null (unbekannt), Werte begrenzt. */
function sanitizeValues(arr) { return [0, 1, 2, 3].map(j => { const v = Array.isArray(arr) ? n(arr[j]) : null; return v == null ? null : Math.min(j === 0 ? 1000 : 100, Math.max(0, v)); }); }

/** Anzeigename mit Marke, damit Varianten unterscheidbar bleiben. */
function label(i) { return i && i.product && i.product.brand ? i.name + ' · ' + i.product.brand : i ? i.name : ''; }
/** Scan-Daten einer Zutat: eigenständiges Produkt (product) oder in eine Zutat übernommene Makros (scan). */
function info(i) { return i ? i.product || i.scan || null : null; }
/** Zutat zu einem Barcode finden: eigenständiges Produkt oder Zutat, in die er zusammengeführt wurde. */
function findByBarcode(ingredients, code) { return ingredients.find(i => i.id === productId(code) || (Array.isArray(i.barcodes) && i.barcodes.includes(code))) || null; }

/**
 * Führt ein gescanntes Produkt mit einer bestehenden Zutat zusammen: Die Zutat übernimmt Makros, Bezug (100 g/ml)
 * und Barcode, wird „Mag ich“ (Ablehnungen bleiben – die fragt die Oberfläche vorher ab). Rezepte, die das
 * Produkt nutzen, zeigen danach auf die Zutat; das Produkt selbst verschwindet. Name und Kategorie der Zutat bleiben.
 */
function mergeInto(s, target, src) {
  const p = src.product || src.scan; if (!target || !p || target === src || target.product) return false;
  target.nutrition = src.nutrition.slice(0, 4);
  target.scan = { ...p, extra: { ...p.extra }, checks: (p.checks || []).slice(), name: src.name };
  target.barcodes = [...new Set([...(target.barcodes || []), ...(src.barcodes || []), p.barcode])].slice(-30);
  if (target.status !== 'dislike') target.status = 'like';
  const recipes = [...(s.own || []), ...Object.values(s.edits || {})];
  for (const r of recipes) {
    if (!r.items.some(x => x.id === src.id)) continue;
    const out = [];
    for (const x of r.items) {
      const id = x.id === src.id ? target.id : x.id, same = out.find(o => o.id === id && o.unit === x.unit);
      if (same) { same.amount += x.amount; if (same.g != null) same.g = same.amount; } else out.push({ ...x, id });
    }
    r.items = out;
  }
  if (s.ingredients.includes(src)) s.ingredients = s.ingredients.filter(i => i !== src);
  s.history = (s.history || []).filter(h => h.id !== src.id);
  for (const i of s.ingredients) if (i.parent === src.id) delete i.parent;
  return true;
}

/* ---------- 9.6 · Zuordnung über den Namen (Identität) statt über die Kategorie ---------- */
const stem = w => w.length > 4 ? w.replace(/(en|n|s|e)$/, '') : w;
/**
 * Passt der Name einer Zutat zum Produktnamen? Ganzes Wort (auch Plural) oder Grundwort am Ende eines
 * Kompositums („Weizentortillas“ → „Tortilla“). Bestimmungswörter zählen nicht („Dinkelmehl“ ≠ „Dinkel“).
 * 0 = passt nicht, sonst Stärke (2 = ganzes Wort, 1 = Kompositum).
 */
function nameMatch(genericName, productName) {
  const g = wordsOf(genericName).replace(/:$/, ''), p = wordsOf(productName);
  if (g.length < 3 || !p || formConflict(genericName, productName)) return 0;
  if (g.includes(' ')) return (' ' + p + ' ').includes(' ' + g + ' ') ? 2 : 0;
  const gs = stem(g);
  let best = 0;
  for (const w of p.split(' ')) {
    if (w === g || stem(w) === gs) return 2;
    if (w.length > g.length + 2 && (w.endsWith(g) || stem(w).endsWith(gs))) best = 1;
  }
  return best;
}
/**
 * Mögliche bestehende Zutaten für ein gescanntes Produkt, beste zuerst.
 * how: 'name' (Name passt) oder 'kategorie' (nur Kategorie passt → immer unsicher). hasValues/otherBrand helfen bei der Entscheidung.
 */
function candidates(ingredients, prod) {
  const out = [], seen = new Set(), tags = (prod.categories || []).slice().reverse();
  for (const i of ingredients) {
    if (i.product) continue;
    const m = nameMatch(i.name, prod.name || '') || nameMatch(i.name, prod.generic || '');
    if (m) { out.push({ id: i.id, how: 'name', score: 100 + m * 20 + wordsOf(i.name).length }); seen.add(i.id); }
  }
  for (const t of tags) for (const [re, name] of TAG_MAP) {
    if (!name || !re.test(t)) continue;
    const i = ingredients.find(x => !x.product && lower(x.name) === lower(name));
    if (i && !seen.has(i.id) && !formConflict(i.name, prod.name || '')) { out.push({ id: i.id, how: 'kategorie', score: 10 }); seen.add(i.id); }
  }
  const byId = new Map(ingredients.map(i => [i.id, i]));
  return out.sort((a, b) => b.score - a.score).slice(0, 6).map(c => {
    const i = byId.get(c.id), sc = i.scan;
    return { ...c, name: i.name, status: i.status, hasValues: !!(i.nutrition && (sc || i.nutSet ? i.nutrition.some(v => v != null) : i.nutrition.some(v => v))),
      otherBrand: sc && sc.barcode !== prod.barcode ? [sc.name, sc.brand].filter(Boolean).join(' · ') : '' };
  });
}
/** Sichere Zuordnung? Nur bei eindeutigem Namenstreffer, dessen Zutat noch keine Werte einer anderen Marke trägt. */
function confident(cands) {
  const named = cands.filter(c => c.how === 'name');
  return named.length >= 1 && (named.length === 1 || named[0].score > named[1].score) && !named[0].otherBrand && named[0].status !== 'dislike' ? named[0] : null;
}
/** Makros eines Scans stecken in einer Zutat, deren Name nicht zum Produkt passt, obwohl eine passende Zutat existiert (z. B. Tortilla in „Brot“). */
function misplaced(ingredients) {
  const out = [];
  for (const i of ingredients) {
    if (i.product || !i.scan || i.keepScan || nameMatch(i.name, i.scan.name || '')) continue;
    const to = ingredients.find(x => !x.product && x !== i && !x.scan && nameMatch(x.name, i.scan.name || ''));
    if (to) out.push({ from: i.id, to: to.id, product: [i.scan.name, i.scan.brand].filter(Boolean).join(' · ') });
  }
  return out;
}
/** Verweise auf eine Zutat in eigenen/bearbeiteten Rezepten und Rezeptentwürfen umbiegen; gleiche Zutat + Einheit wird addiert. */
function remapRecipes(s, fromId, toId) {
  let n = 0;
  for (const r of [...(s.own || []), ...Object.values(s.edits || {})]) {
    if (!r.items || !r.items.some(x => x.id === fromId)) continue;
    n++;
    const out = [];
    for (const x of r.items) {
      const id = x.id === fromId ? toId : x.id, same = out.find(o => o.id === id && o.unit === x.unit);
      if (same) { same.amount = Math.round((same.amount + x.amount) * 1000) / 1000; if (same.g != null) same.g = same.amount; } else out.push({ ...x, id });
    }
    r.items = out;
  }
  for (const it of (s.discover && s.discover.items) || []) for (const l of (it.draft && it.draft.lines) || []) if (l.id === fromId) l.id = toId;
  return n;
}
function usage(s, id) { return [...(s.own || []), ...Object.values(s.edits || {})].filter(r => r.items && r.items.some(x => x.id === id)); }
/**
 * 9.6 · Zwei beliebige Zutaten zusammenführen. keep bleibt, drop verschwindet.
 * opt.values/status/category/name: 'keep' | 'drop' – welcher Eintrag bei Widersprüchen gewinnt.
 * Mengen und Einheiten in Rezepten bleiben erhalten; Barcodes, Umrechnungen und Tags werden vereinigt.
 */
function mergeIngredients(s, keep, drop, opt = {}) {
  if (!keep || !drop || keep === drop) return false;
  const dp = drop.product || drop.scan;
  if (opt.values === 'drop') {
    keep.nutrition = (drop.nutrition || [null, null, null, null]).slice(0, 4);
    if (keep.product) keep.product = { ...keep.product, ref: dp && dp.ref ? { ...dp.ref } : { qty: 100, unit: (drop.ref && drop.ref.unit) || 'g' }, refKnown: true, edited: true };
    else if (dp) { keep.scan = { ...dp, extra: { ...(dp.extra || {}) }, checks: (dp.checks || []).slice(), name: drop.scan ? drop.scan.name : drop.name }; delete keep.nutSet; delete keep.ref; }
    else { delete keep.scan; keep.nutSet = true; if (drop.ref) keep.ref = { ...drop.ref }; else delete keep.ref; }
  }
  const codes = [...(keep.barcodes || []), ...(drop.barcodes || []), ...(drop.product ? [drop.product.barcode] : []), ...(drop.scan ? [drop.scan.barcode] : [])].filter(c => !(keep.product && c === keep.product.barcode));
  if (codes.length) keep.barcodes = [...new Set(codes)].slice(-30);
  if (drop.units) keep.units = { ...drop.units, ...(keep.units || {}) };
  if (drop.labels) keep.labels = [...new Set([...(keep.labels || []), ...drop.labels])].slice(0, 24);
  if (opt.status === 'drop') keep.status = drop.status;
  if (opt.category === 'drop') keep.category = drop.category;
  if (opt.name === 'drop' && !keep.product) keep.name = drop.name;
  const recipes = remapRecipes(s, drop.id, keep.id);
  s.ingredients = s.ingredients.filter(i => i !== drop);
  s.history = (s.history || []).filter(h => h.id !== drop.id);
  for (const i of s.ingredients) if (i.parent === drop.id) { if (keep.product) delete i.parent; else i.parent = keep.id; }
  if (keep.parent === drop.id) delete keep.parent;
  return { recipes };
}

/* ---------- 9.6 · Nährwerttabelle per Texterkennung (Etikettfoto) ---------- */
/**
 * Liest Energie, Fett, Kohlenhydrate, Eiweiß und die Bezugsmenge aus erkanntem Etikett-Text.
 * Nimmt die erste Zahl der Zeile (Spalte „je 100 g/ml“). Nichts gefunden → null (wird nie geraten).
 * uncertain: Felder, die geprüft werden sollten (z. B. „< 0,5 g“, kcal aus kJ berechnet, OCR-Zweifel).
 */
function parseLabel(raw) {
  const text = String(raw || '').replace(/\r/g, '').replace(/(\d)\s*,\s*(\d)/g, '$1.$2').replace(/(\d)[oO](?=\d|\s*g\b)/g, '$10');
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const low = lines.map(l => lower(l));
  const out = { ref: null, kcal: null, kj: null, p: null, c: null, f: null, uncertain: [], found: [] };
  const refM = lower(text).match(/(?:je|pro|per|\/)\s*100\s*(g|ml)\b/) || lower(text).match(/\b100\s*(g|ml)\b/);
  if (refM) out.ref = refM[1];
  const numAfter = (l, label) => { const ix = l.search(label); const rest = ix >= 0 ? l.slice(ix) : l; const m = rest.match(/(<\s*)?(\d+(?:\.\d+)?)\s*(g|mg)?\b/); if (!m) return null; return { v: Number(m[2]) / (m[3] === 'mg' ? 1000 : 1), lt: !!m[1] }; };
  for (let k = 0; k < low.length; k++) {
    const l = low[k];
    if (/(brennwert|energie|energy)/.test(l) || /\bk[jJ]\b|kcal/.test(l)) {
      const both = (l + ' ' + (low[k + 1] || ''));
      const kc = both.match(/(\d+(?:\.\d+)?)\s*kcal/), kj = both.match(/(\d+(?:\.\d+)?)\s*kj/);
      if (kc && out.kcal == null) out.kcal = Number(kc[1]);
      if (kj && out.kj == null) out.kj = Number(kj[1]);
      continue;
    }
    if (/davon|gesättigt|gesattigt|fettsäur|fettsaur|zucker|ballast|salz/.test(l)) continue;
    const set = (key, label) => { if (out[key] != null) return; const r = numAfter(l, label); if (r) { out[key] = r.v; if (r.lt) out.uncertain.push(key); } };
    if (/^\s*fett\b|^\s*fat\b/.test(l)) set('f', /fett|fat/);
    else if (/kohlenhydrat|carbohydrate/.test(l)) set('c', /kohlenhydrat\w*|carbohydrate\w*/);
    else if (/eiwei(ß|ss|b)|protein/.test(l)) set('p', /eiwei\w*|protein\w*/);
  }
  // Mehr als 100 g je 100 g ist unmöglich (typischer Lesefehler: „21 g“ → „219“) → nicht übernehmen, nur melden
  out.raw = {};
  for (const k of ['p', 'c', 'f']) if (out[k] != null && out[k] > 100) { out.raw[k] = out[k]; out[k] = null; out.uncertain.push(k); }
  if (out.kcal != null && out.kcal > 950) { out.raw.kcal = out.kcal; out.kcal = null; out.uncertain.push('kcal'); }
  if (out.kcal == null && out.kj != null) { out.kcal = Math.round(out.kj / KJ_PER_KCAL); out.uncertain.push('kcal'); }
  for (const k of ['kcal', 'p', 'c', 'f']) if (out[k] != null) out.found.push(k);
  // Plausibilität: grobe Abweichung Energie ↔ Makros → Energie prüfen lassen, nichts ändern
  if (out.kcal != null && out.p != null && out.c != null && out.f != null) {
    const est = out.p * 4 + out.c * 4 + out.f * 9;
    if (Math.abs(est - out.kcal) > Math.max(40, 0.25 * Math.max(est, out.kcal))) out.uncertain.push('kcal');
  }
  if (!out.ref) out.uncertain.push('ref');
  return out;
}

const api = { nameMatch, candidates, confident, misplaced, remapRecipes, usage, mergeIngredients, parseLabel, OFF_API, OFF_FIELDS, KJ_PER_KCAL, LABELS, NUT_KEYS, EXTRA_KEYS, CAT_EMOJI, checkDigit, normalize, readCode, parseGS1, instoreKey, productId, info, findByBarcode, mergeInto, productUrl, lookupUrl, parseQuantity,
  pickNutrition, plausibility, matchGeneric, formConflict, wordsOf, suggestCategory, parseOFF, toIngredient, sanitizeProduct, sanitizeValues, label };
root.FS = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
