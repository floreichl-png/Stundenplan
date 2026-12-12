/* FoodFlow · Rezepte entdecken (Logik ohne DOM).
   Quelle sind Rezeptpakete (rezepte.js oder importierte JSON-Dateien) mit bewährten Rezepten von Rezeptseiten.
   Ein Paket wird einmal in Karten übersetzt, Zutaten werden der Datenbank zugeordnet, Passung und offene Punkte berechnet.
   Fehlende Angaben werden nie erfunden; Abweichungen vom Original stehen sichtbar auf der Karte. */
(function (root) {
'use strict';
const F = root.FF || (typeof require !== 'undefined' ? require('./core.js') : null);
const AVAILABLE = ['Reiskocher', 'Herd', 'Ofen', 'Mikrowelle'];
const CATS = ['Gemüse', 'Obst', 'Protein', 'Getreide', 'Milchprodukte', 'Fettquellen', 'Vorrat', 'Gewürze', 'Snacks', 'Sonstiges'];
const norm = s => String(s || '').toLowerCase().replace(/[:\s]+$/, '').replace(/\s+/g, ' ').trim();
const str = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';
const num = (x, lo, hi) => { const n = Number(x); return x != null && x !== '' && Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
const strList = (a, n, len) => (Array.isArray(a) ? a : []).filter(x => typeof x === 'string').map(x => x.slice(0, len)).slice(0, n);

/** Nur sichere Webadressen (https) als Quelle. */
function safeUrl(u) { try { const x = new URL(String(u)); return x.protocol === 'https:' && x.hostname.includes('.') ? x.href.slice(0, 500) : ''; } catch (e) { return ''; } }
function cleanSource(s) {
  if (!s || typeof s !== 'object') return null;
  const url = safeUrl(s.url); if (!url) return null;
  return { site: str(s.site, 60) || new URL(url).hostname.replace(/^www\./, ''), url, title: str(s.title, 120), rating: num(s.rating, 0, 5), votes: num(s.votes, 0, 10000000) };
}

/** Prüft ein Rezeptpaket (aus rezepte.js oder einer importierten Datei). Wirft bei ungültigem Format. */
function validatePack(p) {
  if (!p || typeof p !== 'object' || typeof p.id !== 'string' || !/^[a-z0-9-]{3,60}$/.test(p.id) || !Array.isArray(p.recipes)) throw new Error('Keine gültige FoodFlow-Rezeptauswahl.');
  const recipes = p.recipes.slice(0, 300).map(r => {
    if (!r || typeof r.id !== 'string' || !/^[a-z0-9-]{2,80}$/.test(r.id) || typeof r.name !== 'string' || !r.name.trim()) return null;
    const items = (Array.isArray(r.items) ? r.items : []).slice(0, 60).map(x => ({ name: str(x && x.name, 60).trim(), amount: num(x && x.amount, 0.001, 100000), unit: F.UNITS.includes(x && x.unit) ? x.unit : '', note: str(x && x.note, 160) })).filter(x => x.name);
    return { id: r.id, name: r.name.trim().slice(0, 80), cuisine: str(r.cuisine, 30), type: ['m', 's', 'b'].includes(r.type) ? r.type : 'm', servings: num(r.servings, 1, 100), minutes: num(r.minutes, 1, 600),
      devices: strList(r.devices, 6, 30).filter(d => AVAILABLE.includes(d)), missingDevices: strList(r.missingDevices, 6, 40), emoji: str(r.emoji, 8) || '🍲',
      source: cleanSource(r.source), items, steps: strList(r.steps, 40, 600), adaptations: strList(r.adaptations, 10, 240), notes: strList(r.notes, 10, 240), tags: F.tagsFrom(strList(r.tags, 10, 30).join(',')),
      manual: Array.isArray(r.manual) ? [0, 1, 2, 3].map(j => num(r.manual[j], 0, 20000)) : [null, null, null, null] };
  }).filter(Boolean);
  const newIngredients = (Array.isArray(p.newIngredients) ? p.newIngredients : []).slice(0, 200).map(x => Array.isArray(x) ? { name: str(x[0], 60).trim(), category: CATS.includes(x[1]) ? x[1] : 'Sonstiges' } : null).filter(x => x && x.name);
  return { id: p.id, title: str(p.title, 80) || p.id, created: str(p.created, 20), recipes, newIngredients };
}

/** Übernimmt ein Paket: fehlende Zutaten werden als „Unbekannt“ angelegt (nie mit einer Bewertung), Rezepte werden zu neuen Karten. */
function loadPack(s, rawPack, now) {
  const pack = validatePack(rawPack);
  s.discover = s.discover || { items: [], packs: [] };
  s.discover.packs = s.discover.packs || [];
  const byName = new Map(s.ingredients.filter(i => !i.product).map(i => [norm(i.name), i])); // nie still auf Markenprodukte abbilden
  let newIngs = 0, newCards = 0, skipped = 0;
  const ensure = (name, category) => {
    let ing = byName.get(norm(name));
    if (!ing) { ing = { id: 'custom-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: name.slice(0, 60), category: category || 'Sonstiges', emoji: '✳', nutrition: [0, 0, 0, 0], status: 'unknown' }; s.ingredients.push(ing); byName.set(norm(name), ing); newIngs++; }
    return ing;
  };
  for (const n of pack.newIngredients) ensure(n.name, n.category);
  for (const r of pack.recipes) {
    const key = 'pick:' + r.id;
    if (s.discover.items.some(i => i.key === key) || (r.source && s.discover.items.some(i => i.source && i.source.url === r.source.url))) { skipped++; continue; }
    const lines = r.items.map(x => {
      const ing = ensure(x.name, 'Sonstiges');
      const raw = (x.unit === 'n. B.' ? 'nach Belieben ' : x.amount != null ? `${String(x.amount).replace('.', ',')} ${x.unit} ` : '') + x.name + (x.note ? ` (${x.note})` : '');
      return { raw: raw.slice(0, 200), amount: x.amount, unit: x.unit, id: ing.id, auto: false, notes: x.note ? [x.note] : [] };
    });
    s.discover.items.push({ key, packId: pack.id, status: 'new', addedAt: now || new Date().toISOString(), decidedAt: '', reviewed: true, recipeId: null,
      source: r.source, cuisine: r.cuisine, emoji: r.emoji, adaptations: r.adaptations, notes: r.notes,
      draft: { name: r.name, type: r.type, servings: r.servings, minutes: r.minutes, devices: r.devices, missingDevices: r.missingDevices, tags: [r.cuisine, ...r.tags].filter(Boolean), lines, steps: r.steps, manual: r.manual } });
    newCards++;
  }
  if (!s.discover.packs.includes(pack.id)) s.discover.packs.push(pack.id);
  return { title: pack.title, newCards, newIngs, skipped };
}

/* ---------- Bewertung & offene Punkte ---------- */
function statusOf(s, id) { const i = s.ingredients.find(x => x.id === id); return i ? i.status : null; }
function ingName(s, id) { const i = s.ingredients.find(x => x.id === id); return i ? i.name : id; }
const hasAmount = l => l.unit === 'n. B.' || (l.amount > 0 && F.UNITS.includes(l.unit));

/** Offene Punkte eines Entwurfs. blocking = verhindert Einplanung. */
function issues(s, item) {
  const d = item.draft || {}, out = [];
  const add = (key, text, blocking = true) => out.push({ key, text, blocking });
  if (!String(d.name || '').trim()) add('name', 'Name fehlt.');
  const lines = d.lines || [];
  if (!lines.length) add('ingredients', 'Keine Zutaten.');
  const unmapped = lines.filter(l => !l.id), noAmount = lines.filter(l => l.id && !hasAmount(l));
  if (unmapped.length) add('unmapped', 'Nicht zugeordnet: ' + unmapped.map(l => l.raw).join(' · '));
  if (noAmount.length) add('amount', 'Menge fehlt: ' + noAmount.map(l => ingName(s, l.id)).join(', '));
  if (!(d.servings > 0)) add('servings', 'Portionenzahl fehlt.');
  if (!(d.steps || []).length) add('steps', 'Zubereitungsschritte fehlen.');
  if (!(d.minutes > 0)) add('minutes', 'Kochzeit fehlt.');
  const st = id => statusOf(s, id), names = f => [...new Set(lines.filter(l => l.id && f(st(l.id))).map(l => ingName(s, l.id)))];
  const disliked = names(x => x === 'dislike'), unknown = names(x => x === 'unknown'), neutral = names(x => x === 'neutral');
  if (disliked.length) add('dislike', 'Enthält abgelehnte Zutaten: ' + disliked.join(', '));
  if (unknown.length) add('unknown', 'Noch nicht bewertete Zutaten: ' + unknown.join(', '));
  if (neutral.length) add('neutral', 'Neutrale Zutaten (nur als Probiergericht): ' + neutral.join(', '), false);
  if ((d.missingDevices || []).length) add('device', 'Gerät nicht vorhanden: ' + d.missingDevices.join(', '), false);
  if (!item.reviewed) add('review', 'Entwurf noch nicht von dir geprüft.');
  return out;
}

/** Warum könnte es passen? Kurze, überprüfbare Gründe plus Punktzahl zum Sortieren. */
function assess(s, catalog, item) {
  const d = item.draft || {}, lines = (d.lines || []).filter(l => l.id && l.unit !== 'n. B.'), reasons = [], warnings = [];
  let score = 0;
  const st = l => statusOf(s, l.id);
  const src = item.source;
  if (src && src.rating != null && src.votes != null) { reasons.push(`${String(src.rating).replace('.', ',')} ★ bei ${src.votes.toLocaleString('de-DE')} Bewertungen (${src.site})`); score += Math.min(2, Math.log10(1 + src.votes) * (src.rating - 3.5)); }
  const liked = lines.filter(l => st(l) === 'like').length, disliked = lines.filter(l => st(l) === 'dislike'), unknown = lines.filter(l => st(l) === 'unknown');
  if (lines.length) {
    if (liked === lines.length) { reasons.push('Alle Hauptzutaten sind freigegeben'); score += 4; }
    else { reasons.push(`${liked} von ${lines.length} Hauptzutaten freigegeben`); score += 3 * liked / lines.length; }
  }
  if (disliked.length) { warnings.push('Enthält abgelehnte Zutat: ' + [...new Set(disliked.map(l => ingName(s, l.id)))].join(', ')); score -= 20; }
  score -= unknown.length * .4;
  if (d.type === 'm') score += 1.5; else if (d.type === 's') score += 1; else { warnings.push('Eher Frühstück – das planst du meist selbst'); score -= 1; }
  if (d.minutes > 0) { if (d.minutes <= s.settings.maxTime) { reasons.push(`ca. ${d.minutes} Min. aktive Zeit`); score += 1; } else { warnings.push(`${d.minutes} Min. – länger als dein Limit von ${s.settings.maxTime} Min.`); score -= 1; } }
  const dev = (d.devices || []).filter(x => AVAILABLE.includes(x));
  if ((d.missingDevices || []).length) { warnings.push('Braucht ' + d.missingDevices.join(', ')); score -= 1; }
  else if (dev.length) reasons.push('Mit deinen Geräten machbar: ' + dev.join(', '));
  if (d.servings >= 3 && d.type === 'm') { reasons.push(`Gut zum Vorkochen (${d.servings} Portionen)`); score += .7; }
  const protein = lines.find(l => { const i = s.ingredients.find(x => x.id === l.id); return i && i.category === 'Protein' && st(l) === 'like'; });
  if (protein) { reasons.push('Eiweißquelle: ' + ingName(s, protein.id)); score += .6; }
  const ids = new Set(lines.map(l => l.id));
  let best = null, bestSim = 0;
  if (ids.size) for (const r of catalog) {
    if (item.recipeId && r.id === item.recipeId) continue;
    const other = new Set(r.items.filter(x => x.unit !== 'n. B.').map(x => x.id)); let inter = 0; for (const x of ids) if (other.has(x)) inter++;
    const sim = inter / (ids.size + other.size - inter); if (sim > bestSim) { bestSim = sim; best = r; }
  }
  if (best && bestSim >= .5) { warnings.push(`Ähnlich wie „${best.name}“ in deiner Bibliothek`); score -= 1.5; }
  return { reasons, warnings, score };
}

/** Überführt einen Entwurf in ein Bibliotheksrezept (Mengen pro Portion). Offenes bleibt als „pending“ sichtbar. */
function toRecipe(s, item, existing) {
  const d = item.draft || {}, servings = d.servings > 0 ? d.servings : null;
  const items = [], pending = [];
  for (const l of d.lines || []) {
    if (l.id && l.unit === 'n. B.') items.push({ id: l.id, amount: 1, unit: 'n. B.', g: null });
    else if (l.id && l.amount > 0 && F.UNITS.includes(l.unit) && servings) { const a = Math.round(l.amount / servings * 1000) / 1000; items.push({ id: l.id, amount: a, unit: l.unit, g: l.unit === 'g' ? a : null }); }
    else pending.push(l.raw + (l.id ? '' : ' (nicht zugeordnet)'));
  }
  const blocking = issues(s, item).filter(i => i.blocking && !['dislike', 'unknown'].includes(i.key));
  const extra = [...(item.adaptations || []).map(a => 'Angepasst: ' + a), ...(item.notes || [])];
  return {
    ...(existing || {}),
    id: (existing && existing.id) || 'own-d' + Date.now().toString(16) + '-' + Math.random().toString(16).slice(2, 8),
    name: String(d.name || 'Rezeptidee').trim().slice(0, 80), type: d.type === 'b' || d.type === 's' ? d.type : 'm',
    steps: (d.steps || []).map((t, n) => `${n + 1}. ${t}`).join('\n') + (extra.length ? '\n\nHinweise:\n' + extra.map(x => '• ' + x).join('\n') : ''),
    minutes: d.minutes > 0 ? d.minutes : null, items, pending, servings, devices: (d.devices || []).filter(x => AVAILABLE.includes(x)),
    labels: F.tagsFrom((d.tags || []).join(',')), emoji: (existing && existing.emoji) || item.emoji || '🍲', manual: d.manual || [null, null, null, null],
    source: item.source || undefined, draft: blocking.length > 0, photo: (existing && existing.photo) || ''
  };
}

/** Prüft Einträge aus Sicherungen. Alte TikTok/Instagram-Karten werden zu normalen Karten mit Link. */
function sanitizeItem(v, knownIds) {
  if (!v || typeof v !== 'object' || typeof v.key !== 'string') return null;
  let key = v.key, source = cleanSource(v.source);
  const legacy = /^(tt|ig):([A-Za-z0-9_-]{5,40})$/.exec(key);
  if (legacy) {
    const url = legacy[1] === 'tt' ? `https://www.tiktok.com/video/${legacy[2]}` : `https://www.instagram.com/${v.kind === 'p' ? 'p' : 'reel'}/${legacy[2]}/`;
    source = source || { site: legacy[1] === 'tt' ? 'TikTok' : 'Instagram', url, title: '', rating: null, votes: null };
  } else if (!/^pick:[a-z0-9-]{2,80}$/.test(key)) return null;
  const d = v.draft && typeof v.draft === 'object' ? v.draft : {};
  const draft = {
    name: str(d.name, 80), type: ['m', 's', 'b'].includes(d.type) ? d.type : 'm', servings: num(d.servings, 1, 100), minutes: num(d.minutes, 1, 600),
    devices: strList(d.devices, 6, 30).filter(x => AVAILABLE.includes(x)), missingDevices: strList(d.missingDevices, 6, 40), tags: F.tagsFrom(strList(d.tags, 10, 30).join(',')),
    lines: (Array.isArray(d.lines) ? d.lines : []).slice(0, 60).map(l => ({ raw: str(l && l.raw, 200), amount: num(l && l.amount, 0.001, 100000), unit: F.UNITS.includes(l && l.unit) ? l.unit : '', id: l && typeof l.id === 'string' && knownIds.has(l.id) ? l.id : null, auto: false, notes: strList(l && l.notes, 4, 160) })).filter(l => l.raw || l.id),
    steps: strList(d.steps, 40, 600).filter(Boolean),
    manual: Array.isArray(d.manual) ? [0, 1, 2, 3].map(j => num(d.manual[j], 0, 20000)) : [null, null, null, null]
  };
  return { key, packId: str(v.packId, 60), status: ['new', 'liked', 'maybe', 'nope'].includes(v.status) ? v.status : 'new', addedAt: str(v.addedAt, 30), decidedAt: str(v.decidedAt, 30),
    reviewed: v.reviewed === true, recipeId: str(v.recipeId, 140) || null, source, cuisine: str(v.cuisine, 30), emoji: str(v.emoji, 8),
    adaptations: strList(v.adaptations, 10, 240), notes: strList(v.notes, 10, 240), draft };
}

const api = { validatePack, loadPack, issues, assess, toRecipe, sanitizeItem, cleanSource, safeUrl, AVAILABLE };
root.FD = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
