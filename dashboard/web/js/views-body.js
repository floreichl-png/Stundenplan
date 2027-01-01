/* DayFlow · Ansicht „Körper“: Hologramm als Bühne, links die Liste, rechts die Infokarte, unten der Ebenen-Regler
   (Faszien, Muskeln, Nerven). Ausgewählt ist immer eine Muskelgruppe, ein Nerv oder eine Faszie (S.group).
   Die Leinwand gibt es nur einmal. Sie wandert zwischen dieser Ansicht und der Kachel auf der Startseite. */
(function (root) {
'use strict';
const DF = root.DF, I = DF.bodyInfo, P = DF.bodyParts, L = DF.bodyLayers, X = DF.stretches, B = DF.bodyStudies;
const { esc, icon, WD } = DF.ui;
const S = { group: '', part: '', side: '', tab: 'info', pain: 0, q: '', deep: false, skin: true, bones: true, layer: 1 };
let holo = null, canvas = null, failed = '', api = null, c = null, built = false;
const $ = id => document.getElementById(id);
const put = (el, html) => { if (el && el._html !== html) { el.innerHTML = html; el._html = html; } };
const today = () => c.df.body.log[c.today] || {};
const NAMES = ['Faszien', 'Muskeln', 'Nerven'];
const kindOf = g => (L.byKey[g] ? L.byKey[g].layer : 'muscle'), info = g => L.byKey[g] || I.GROUPS[g];
const stopOf = kind => (kind === 'muscle' ? 1 : L.LAYER[kind].stop), active = () => DF.body3d.kindAt(S.layer);
/** Muskeln der Auswahl: der gewählte Muskel oder die ganze Gruppe. */
const chosen = () => (S.part ? [P.byKey[S.part]] : P.ofGroup(S.group));
const related = (fn, parts) => [...new Set(parts.flatMap(p => fn(p.key)))];
/** Was im Modell zur Auswahl gehört: beim Nerv seine Muskeln, beim Muskel seine Nerven und Faszien. */
function links() {
  if (!S.group) return null;
  if (L.byKey[S.group]) return new Set(L.byKey[S.group].muscles);
  return new Set([...related(L.nervesOf, chosen()), ...related(L.fasciaeOf, chosen())].map(p => p.key));
}

/* ---------- Hologramm ---------- */
/* Direkt nach dem Start ist die Grafik in WebKit manchmal noch nicht bereit oder geht kurz verloren.
   Dann mit neuer Leinwand erneut versuchen, erst danach den Hinweis zeigen. */
const RETRY = [400, 1200, 3000, 6000];
let tries = 0, timer = 0, spot = null, okAt = 0;
function renew() { clearTimeout(timer); timer = 0; if (holo) holo.destroy(); if (canvas) canvas.remove(); holo = canvas = null; failed = ''; if (spot && spot[0].isConnected) place(spot[0], spot[1]); }
function trouble(msg) {
  if (timer) return;
  if (okAt && Date.now() - okAt > 60000) tries = 0; // lief länger stabil
  okAt = 0;
  if (tries < RETRY.length) timer = setTimeout(renew, RETRY[tries++]);
  else { failed = msg; mark(); }
}
function changed() {
  mark();
  if (!holo.ready) { trouble('Grafik ging verloren'); return; }
  clearTimeout(timer); timer = 0; failed = ''; okAt = Date.now();
  if (!holo.mini) push(); look(0);
}
function ensure() {
  if (canvas) return;
  canvas = document.createElement('canvas'); canvas.className = 'holo'; canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Drehbares 3D-Modell des Körpers. Alle Muskeln, Nerven und Faszien stehen auch in der Liste.');
  try { holo = DF.body3d.create(canvas, { onPick: pick, onHover: hover, onFrame: leader, onSpin: () => tools(), onState: changed }); } catch (e) { holo = null; }
  if (!holo) { trouble('WebGL 2 ist nicht verfügbar'); return; }
  const mine = holo;
  mine.promise.then(() => { if (holo !== mine) return; clearTimeout(timer); timer = 0; okAt = Date.now(); mark(); look(0); document.body.classList.add('holo-ready'); }).catch(e => { if (holo === mine) trouble(String((e && e.message) || e)); });
}
function mark() { document.querySelectorAll('[data-holo-state]').forEach(el => { el.hidden = !!(holo && holo.ready); put(el, failed ? '<div><p>Das Hologramm kann gerade nicht angezeigt werden. Alle Texte findest du über die Liste.</p><button type="button" class="btn ghost small" data-action="body-retry">Erneut versuchen</button></div>' : 'Hologramm wird aufgebaut …'); }); }
/** Leinwand dorthin hängen, wo sie gebraucht wird. */
function place(slot, mini) {
  spot = [slot, mini];
  ensure();
  if (canvas.parentElement !== slot) { slot.prepend(canvas); if (!slot.querySelector('[data-holo-state]')) { const s = document.createElement('div'); s.className = 'holo-state'; s.dataset.holoState = ''; slot.append(s); } }
  mark();
  if (!holo) { canvas.remove(); return; }
  const was = holo.mini; holo.mini = mini;
  if (mini) holo.set({ group: '', part: '', side: '', zone: null, deep: false, skin: true, bones: true, inset: [0, 0, 0], heat: today(), layer: 1, links: null }, true);
  else push();
  if (was !== mini || !holo._placed) { holo._placed = true; if (mini) holo.spin = !matchMedia('(prefers-reduced-motion: reduce)').matches; look(0); }
}
/** Steht die Karte rechts neben dem Körper (und nicht darunter)? */
function docked() { const card = $('bodyCard'); return !!S.group && !!card && !card.hidden && card.offsetLeft > canvas.clientWidth * 0.45; }
function pains() { return I.GROUPS[S.group] ? I.GROUPS[S.group].pains : []; }
function push() {
  if (!holo) return;
  const w = canvas.clientWidth, side = document.querySelector('.body-side'), card = $('bodyCard'), foot = document.querySelector('.body-foot'), z = S.tab === 'pain' && pains().length ? pains()[S.pain].zone : null;
  holo.set({ layer: S.layer, links: links(), group: S.group, part: S.part, side: S.side, deep: S.deep, skin: S.skin, bones: S.bones, zone: z || null, heat: S.group ? {} : today(), inset: [side ? side.offsetWidth : 0, docked() ? w - card.offsetLeft + 8 : 0, foot ? foot.offsetHeight + 16 : 0] });
}
function look(ms) { if (holo && holo.ready) { if (!holo.mini && S.group) holo.focus(info(S.group).view, ms); else holo.home(ms); } }
function pick(it) {
  if (holo.mini) { open(it ? it.group : ''); return; }
  if (!it) { back(); return; }
  if (it.group === S.group) select(S.group, S.part === it.key ? '' : it.key, { keep: true });
  else select(it.group, '');
}
function hover(it, xy) {
  const t = $('holoTip'); if (!t || holo.mini) return;
  if (!it || !xy) { t.hidden = true; return; }
  put(t, `<b>${esc(it.part.de)}</b><span>${esc(it.kind === 'muscle' ? I.GROUPS[it.group].title : it.part.la)}${it.side ? (it.side === 'l' ? ', links' : ', rechts') : ''}</span>`);
  t.hidden = false; t.style.transform = `translate(${Math.min(xy[0] + 16, canvas.clientWidth - 210)}px,${Math.max(8, xy[1] - 14)}px)`;
}
/** Linie von der Auswahl zur Karte. */
function leader() {
  const svg = $('holoLead'); if (!svg || holo.mini) return;
  const card = $('bodyCard'), a = docked() ? holo.anchor() : null;
  if (!a) { svg.style.display = 'none'; return; }
  const x2 = card.offsetLeft, y2 = card.offsetTop + 46, mx = Math.max(a[0] + 20, x2 - 70);
  svg.style.display = ''; svg.firstElementChild.setAttribute('d', `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${mx.toFixed(1)} ${y2}H${x2}`);
  svg.lastElementChild.setAttribute('cx', a[0].toFixed(1)); svg.lastElementChild.setAttribute('cy', a[1].toFixed(1));
}

/* ---------- Teile ---------- */
const plain = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
/** Nerven und Faszien suchen: deutscher Name, lateinischer Name, dann Beschreibung. */
function searchLayers(q) {
  const w = plain(q.trim()), hit = f => L.PARTS.filter(p => plain(f(p)).includes(w)), a = hit(p => p.title + ' ' + p.la);
  return (w.length > 3 ? [...a, ...hit(p => p.fact + ' ' + p.sign + ' ' + p.tight).filter(p => !a.includes(p))] : a).slice(0, 8);
}
function listHtml() {
  const log = today();
  const item = (g, part) => {
    const G = info(g), k = kindOf(g), p = part && P.byKey[part], pain = log[g] ? Math.max(log[g].l || 0, log[g].r || 0) : 0, on = S.group === g && (part ? S.part === part : !S.part || !S.q);
    const sub = p ? G.title : S.q && k !== 'muscle' ? L.LAYER[k].one + ' · ' + G.sub : G.sub;
    return `<button type="button" class="bl k-${k}${on ? ' on' : ''}" data-action="body-group" data-group="${g}"${part ? ` data-part="${part}"` : ''}${on ? ' aria-current="true"' : ''}><span>${esc(p ? p.de : G.title)}<small>${esc(sub)}</small></span>${pain ? `<i class="pd p${pain}" title="Schmerz heute: ${I.PAIN[pain]}"></i>` : ''}</button>`;
  };
  if (S.q.trim()) {
    const m = I.search(S.q, P.PARTS).map(x => item(x.group, x.part)), n = searchLayers(S.q).map(p => item(p.key)), all = active() === 'muscle' ? [...m, ...n] : [...n, ...m];
    return all.length ? all.join('') : '<p class="bl-none">Nichts gefunden. Versuch es mit „Wade“, „Ischias“ oder „Rückenfaszie“.</p>';
  }
  const k = active();
  if (k !== 'muscle') return L.LAYER[k].regions.map(([t, r]) => `<h3>${t}</h3>${L.ofLayer(k).filter(p => p.region === r).map(p => item(p.key)).join('')}`).join('');
  return I.REGIONS.map(([t, gs]) => `<h3>${t}</h3>${gs.map(g => item(g)).join('')}`).join('');
}
const seg = (label, items) => `<div class="seg" role="group" aria-label="${label}">${items.map(([a, v, t, on]) => `<button type="button" data-action="${a}" data-v="${v}" aria-pressed="${on}">${t}</button>`).join('')}</div>`;
function painLog(G) {
  const cur = today()[G.key] || {}, mid = P.ofGroup(G.key).every(p => p.mid), sides = mid ? [['l', 'Heute']] : S.side ? [[S.side, S.side === 'l' ? 'Links' : 'Rechts']] : [['l', 'Links'], ['r', 'Rechts']];
  const days = Array.from({ length: 14 }, (_, i) => DF.tt.addDays(c.today, i - 13));
  const v = k => { const p = (c.df.body.log[k] || {})[G.key]; return p ? Math.max(p.l || 0, p.r || 0) : 0; };
  const any = days.some(v);
  return `<div class="plog"><h4>Wie stark ist es heute?</h4>${sides.map(([s, t]) => `<div class="plog-row"><span>${t}</span><div class="lv4" role="group" aria-label="Schmerz ${t}">${I.PAIN.map((n, i) => `<button type="button" class="p${i}" data-action="body-pain" data-side="${s}" data-n="${i}" aria-pressed="${(cur[s] || 0) === i}">${i ? n : 'Keiner'}</button>`).join('')}</div></div>`).join('')}
    ${any ? `<div class="p14" role="img" aria-label="Letzte 14 Tage: ${days.filter(v).length} Tage mit Schmerz">${days.map(k => `<i class="p${v(k)}" title="${WD[DF.ui.wdOf(k)]} ${DF.ui.dotDate(k)} ${I.PAIN[v(k)]}"></i>`).join('')}</div><small class="muted">Letzte 14 Tage, rechts ist heute</small>` : ''}
    ${Math.max(cur.l || 0, cur.r || 0) >= 3 ? '<p class="note err">Starker Schmerz ist ein Stoppzeichen. Heute nicht belasten und ärztlich abklären lassen.</p>' : ''}</div>`;
}
const studyHtml = id => { const e = B.STUDIES[id]; return `<div class="study"><p><b>${esc(e.who)}</b><span class="evl e-${e.level}">${esc(B.LEVEL[e.level])}</span></p><p>${esc(e.text)}</p><p class="study-f"><span>${esc(e.kind)}</span><button type="button" class="lk" data-action="body-source" data-id="${e.id}" aria-label="Studie ${esc(e.who)} öffnen">Studie öffnen</button></p></div>`; };
const studiesHtml = ids => [...new Set(ids)].map(studyHtml).join('');
/* ---------- Übungen ---------- */
function exHtml(e) {
  const hit = S.part && e.aim.includes(S.part);
  return `<button type="button" class="ex" data-action="body-video" data-id="${e.id}" aria-label="Video ansehen: ${esc(e.t)}, ${esc(e.len)} Minuten"><span class="ex-play">${icon('play')}<i>${e.len}</i></span><span class="ex-t"><b>${esc(e.t)}</b><small>${esc(X.KIND[e.kind].label)}${hit ? ', trifft genau diesen Muskel' : e.hard ? ', für Fortgeschrittene' : ''}</small><small class="ex-d">${esc(e.dose)}</small></span></button>`;
}
/** Übungen zur Auswahl. Ist ein einzelner Muskel gewählt, stehen die passenden oben. */
function exercises() {
  const l = L.byKey[S.group];
  if (l) return l.ex.map(id => X.EX[id]);
  const own = X.ofGroup(S.group), roll = Object.values(X.EX).filter(e => e.kind === 'rollen' && !own.includes(e) && chosen().some(p => e.aim.includes(p.key)));
  const all = [...own, ...roll], hit = e => (S.part && e.aim.includes(S.part) ? 0 : 1);
  return all.map((e, i) => [hit(e), i, e]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
}
function stretchHtml() {
  const list = exercises(), p = today()[S.group] || {}, strong = Math.max(p.l || 0, p.r || 0) >= 3, kinds = [...new Set(list.map(e => e.kind))];
  return `${strong ? '<p class="note err">Du hast hier heute starken Schmerz eingetragen. Dehne diese Stelle heute nicht.</p>' : ''}<div class="exs">${list.map(exHtml).join('')}</div>
    <h4>So fühlt es sich richtig an</h4>${kinds.map(k => `<p class="k-rule"><b>${esc(X.KIND[k].label)}:</b> ${esc(X.KIND[k].rule)}</p>`).join('')}
    <p class="vid-note">${icon('lock')}<span>Die Videos kommen von YouTube und laden erst, wenn du eines anklickst.</span></p>
    <details class="more ev"><summary>Was sagt die Forschung?</summary>${studiesHtml([...list.flatMap(e => e.st), ...(list.some(e => e.kind === 'dehnen') ? X.BASE : [])])}</details>`;
}
/* ---------- Karte für Nerv und Faszie ---------- */
const go2 = (p, label) => `<button type="button" class="mc k-${p.layer || 'muscle'}" data-action="body-goto" data-group="${p.group}"${p.layer ? '' : ` data-part="${p.key}"`}>${esc(label || p.title || p.de)}</button>`;
function layerCard(G) {
  const K = L.LAYER[G.layer], nerve = G.layer === 'nerve', list = exercises(), tab = S.tab === 'dehnen' && list.length ? 'dehnen' : S.tab === 'studien' ? 'studien' : 'info';
  let main;
  if (tab === 'dehnen') main = stretchHtml();
  else if (tab === 'studien') main = `${G.st.length ? `<h4>Zu ${nerve ? 'diesem Nerv' : 'dieser Faszie'}</h4>${studiesHtml(G.st)}` : `<p>Zu ${nerve ? 'diesem Nerv' : 'dieser Faszie'} steht keine eigene Studie in der Sammlung. Der Text beschreibt gesichertes Lehrbuchwissen zum Aufbau.</p>`}<h4>Allgemein zu ${K.title}</h4>${studiesHtml(K.base.filter(x => !G.st.includes(x)))}<p class="note">Ausgewertet sind die Kurzfassungen der Studien, nicht jede im Volltext.</p>`;
  else main = `<p class="lead-p">${esc(G.text)}</p>${G.fact ? `<p class="fact">${esc(G.fact)}</p>` : ''}
      ${G.muscles.length ? `<h4>${nerve ? 'Gibt Befehle an' : 'Gehört zu diesen Muskeln'}</h4><div class="mchips">${G.muscles.map(k => go2(P.byKey[k])).join('')}</div>` : ''}
      ${list.length ? `<h4>Übung mit Video</h4><div class="exs">${exHtml(list[0])}</div>${list.length > 1 ? `<button type="button" class="btn quiet small" data-action="body-tab" data-v="dehnen">Alle ${list.length} Übungen ${icon('right')}</button>` : ''}` : ''}
      ${G.tight ? `<h4>Enge Stellen</h4><p>${esc(G.tight)}</p>` : ''}${G.sign ? `<h4>Typische Zeichen</h4><p>${esc(G.sign)}</p>` : ''}${G.doctor ? `<h4>Zum Arzt, wenn</h4><p>${esc(G.doctor)}</p>` : ''}
      <p class="note">${esc(K.dose)}</p><p class="note">Das ist eine Orientierung, keine Diagnose.</p>`;
  return `<div class="bc-h"><div><small>${esc(G.sub)}</small><h2>${esc(G.title)}</h2></div><button type="button" class="icon-btn" data-action="body-close" aria-label="Auswahl schließen">${icon('x')}</button></div>
    <div class="bc-seg">${seg('Bereich', [['body-tab', 'info', 'Überblick', tab === 'info'], ...(list.length ? [['body-tab', 'dehnen', 'Übungen', tab === 'dehnen']] : []), ['body-tab', 'studien', 'Studien', tab === 'studien']])}${G.mid ? '' : sides()}</div>
    <div class="bc-main">${main}</div>`;
}
const sides = () => seg('Seite', [['body-side', 'l', 'Links', S.side === 'l'], ['body-side', '', 'Beide Seiten', !S.side], ['body-side', 'r', 'Rechts', S.side === 'r']]);
/** Welche Nerven und Faszien zum gewählten Muskel gehören, mit Sprung in die andere Ebene. */
function wiring() {
  const parts = chosen(), n = related(L.nervesOf, parts), f = related(L.fasciaeOf, parts), miss = parts.filter(p => L.MISSING[p.key]);
  return `<h4>Nerven und Faszien</h4>${n.length + f.length ? `<div class="mchips">${[...n, ...f].map(p => go2(p)).join('')}</div>` : ''}${miss.map(p => `<p class="muted sm">${esc(p.de)}: ${esc(L.MISSING[p.key])}, im Modell nicht enthalten.</p>`).join('')}`;
}
function evidence(G) {
  return `<details class="more ev"><summary>Woher kommt das?</summary>${G.evidence.map(e => `<p><b>${esc(e.source)}</b> ${esc(e.text)}</p>`).join('')}<p>${G.evidence.length ? 'Studien aus deiner Sprint-Datenbank, dort meist nur als Kurzfassung ausgewertet. Übrige Tipps: allgemeines Trainingswissen.' : esc(G.note)} Schmerzbilder in Anlehnung an gesundheitsinformation.de (IQWiG).</p></details>`;
}
function cardHtml() {
  if (L.byKey[S.group]) return layerCard(L.byKey[S.group]);
  const G = I.GROUPS[S.group], part = S.part && P.byKey[S.part], parts = P.ofGroup(S.group), mid = parts.every(p => p.mid);
  let main;
  if (S.tab === 'regen') {
    main = `<ol class="regen">${G.regen.map(([t, x]) => `<li><b>${esc(t)}</b><p>${esc(x)}</p></li>`).join('')}</ol><p class="note">Baue das ein, wenn der Muskel müde ist. Bei Schmerz zuerst das Schmerzbild ansehen.</p>${evidence(G)}`;
  } else if (S.tab === 'dehnen') main = stretchHtml();
  else if (S.tab === 'pain') {
    const p = G.pains[S.pain];
    main = `<div class="pchips" role="group" aria-label="Schmerzbild wählen">${G.pains.map((x, i) => `<button type="button" class="pc l-${x.level}" data-action="body-pattern" data-n="${i}" aria-pressed="${i === S.pain}"><i></i>${esc(x.label)}</button>`).join('')}</div>
      <div class="pat"><span class="lvtag l-${p.level}">${icon(p.level === 'ok' ? 'check' : p.level === 'sos' ? 'alert' : 'info')}${I.LEVELS[p.level]}</span>
      <h4>So fühlt es sich an</h4><p>${esc(p.feel)}</p><h4>Was dahinterstecken kann</h4><p>${esc(p.cause)}</p><h4>Was jetzt hilft</h4><ul>${p.help.map(h => `<li>${esc(h)}</li>`).join('')}</ul><h4>Zum Arzt, wenn</h4><p>${esc(p.doctor)}</p></div>
      ${painLog(G)}<p class="note">Das ist eine Orientierung, keine Diagnose und keine Freigabe zum Training.</p>${evidence(G)}`;
  } else {
    main = `${part ? `<div class="part"><b>${esc(part.de)}</b><em>${esc(part.la)}</em><p>${esc(part.fn)}</p><button type="button" class="btn quiet small" data-action="body-group" data-group="${S.group}">${icon('left')}Ganze Gruppe</button></div>` : `<p class="lead-p">${esc(G.text)}</p>`}
      <h4>Muskeln</h4><div class="mchips">${parts.map(p => `<button type="button" class="mc" data-action="body-part" data-part="${p.key}" aria-pressed="${p.key === S.part}">${esc(p.de)}</button>`).join('')}</div>
      <h4>Dehnen mit Video</h4><div class="exs">${exHtml(exercises()[0])}</div><button type="button" class="btn quiet small" data-action="body-tab" data-v="dehnen">Alle ${exercises().length} Übungen ${icon('right')}</button>
      ${wiring()}
      <h4>Regeneration</h4><div class="mini-r"><p><b>${esc(G.regen[0][0])}.</b> ${esc(G.regen[0][1])}</p><button type="button" class="btn quiet small" data-action="body-tab" data-v="regen">Alle Tipps ${icon('right')}</button></div>
      <h4>Schmerzbild: Was spürst du?</h4><div class="pchips">${G.pains.map((x, i) => `<button type="button" class="pc l-${x.level}" data-action="body-pattern" data-n="${i}" aria-pressed="false"><i></i>${esc(x.label)}</button>`).join('')}</div>${evidence(G)}`;
  }
  return `<div class="bc-h"><div><small>${esc(G.sub)}</small><h2>${esc(G.title)}</h2></div><button type="button" class="icon-btn" data-action="body-close" aria-label="Auswahl schließen">${icon('x')}</button></div>
    <div class="bc-seg">${seg('Bereich', [['body-tab', 'info', 'Überblick', S.tab === 'info'], ['body-tab', 'dehnen', 'Dehnen', S.tab === 'dehnen'], ['body-tab', 'regen', 'Regeneration', S.tab === 'regen'], ['body-tab', 'pain', 'Schmerz', S.tab === 'pain']])}${mid ? '' : sides()}</div>
    <div class="bc-main">${main}</div>`;
}
function tools() {
  if (!built || !c) return;
  const t = (v, label, on) => `<button type="button" class="ht" data-action="body-layer" data-v="${v}" aria-pressed="${on}">${label}</button>`, b = (v, label) => `<button type="button" class="ht" data-action="body-view" data-v="${v}">${label}</button>`;
  put($('bodyTools'), `<div class="hts" role="group" aria-label="Blickrichtung">${b('front', 'Vorn')}${b('side', 'Seite')}${b('back', 'Hinten')}</div><div class="hts" role="group" aria-label="Ebenen">${t('skin', 'Haut', S.skin)}${t('bones', 'Knochen', S.bones)}${active() === 'nerve' ? '' : t('deep', active() === 'fascia' ? 'Tiefe Faszien' : 'Tiefe Muskeln', S.deep)}${t('spin', 'Drehen', !!(holo && holo.spin))}</div><div class="hts" role="group" aria-label="Zoom"><button type="button" class="ht i" data-action="body-zoom" data-v="0.8" aria-label="Näher">${icon('plus')}</button><button type="button" class="ht i" data-action="body-zoom" data-v="1.25" aria-label="Weiter weg">${icon('minus')}</button><button type="button" class="ht i" data-action="body-reset" aria-label="Ansicht zurücksetzen">${icon('refresh')}</button></div>`);
}

/* ---------- Ebenen-Regler ---------- */
/** Stellung des Reglers anzeigen (der Regler selbst bleibt stehen, damit das Ziehen nicht abreißt). */
function depth() {
  const box = $('bodyDepth'), r = $('bodyLayer'), n = stopOf(active()), near = Math.abs(S.layer - n) < 0.06; if (!box) return;
  if (Number(r.value) !== S.layer) r.value = S.layer;
  r.setAttribute('aria-valuetext', near ? NAMES[n] : `Zwischen ${NAMES[Math.floor(S.layer)]} und ${NAMES[Math.ceil(S.layer)]}`);
  box.style.setProperty('--at', S.layer / 2); box.dataset.kind = active();
  box.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', i === n));
  const k = active(); put($('bodyIntro'), k === 'muscle' ? 'Klick auf einen Muskel oder such ihn hier.' : esc(L.LAYER[k].intro));
}
function setLayer(v) {
  const was = active(); S.layer = Math.min(2, Math.max(0, v));
  if (active() !== was) { if ($('holoTip')) $('holoTip').hidden = true; put($('bodyList'), listHtml()); $('bodyList').scrollTop = 0; tools(); }
  depth(); push();
}

/* ---------- Video ---------- */
/* Im Browser ein eingebetteter Player. In der Mac-App legt Swift einen eigenen Player über das Feld #vid,
   weil YouTube Einbettungen aus einer App-Adresse (dayflow://) ablehnt. */
let vidWatch = null;
const vidRect = () => { const el = $('vid'), b = el.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; };
function openVideo(id) {
  const e = X.EX[id], K = X.KIND[e.kind], off = navigator.onLine === false;
  DF.ui.modal(`<div class="vid" id="vid"><p>${off ? 'Kein Internet. Die Schritte kannst du trotzdem lesen.' : 'Video wird geladen …'}</p></div>
    <div class="kino-t"><small>${esc(K.label)}</small><h2>${esc(e.t)}</h2><ol class="regen">${e.steps.map(x => `<li><p>${esc(x)}</p></li>`).join('')}</ol>
    <h4>Wie oft?</h4><p>${esc(e.dose)}</p>${e.tip ? `<h4>Tipp</h4><p>${esc(e.tip)}</p>` : ''}<h4>So fühlt es sich richtig an</h4><p>${esc(K.rule)}</p>
    <p class="vid-note">${icon('lock')}<span>Video von „${esc(e.ch)}“ bei YouTube${e.lang === 'en' ? ', auf Englisch' : ''}. YouTube sieht, dass du es abspielst.</span></p></div>
    <div class="modal-actions"><button type="button" class="btn ghost" data-action="body-video-web" data-id="${e.id}">Auf YouTube öffnen</button><button type="button" class="btn" data-action="body-video-close">Fertig</button></div>`, { cls: 'kino', label: 'Übung: ' + e.t, onClose: stopVideo });
  if (off) return;
  if (DF.native.has) {
    DF.native.call('video', { id: e.vid, rect: vidRect() }).catch(videoFailed);
    const move = () => { if ($('vid')) DF.native.send('videoFrame', { rect: vidRect() }); };
    $('vid').closest('.modal').addEventListener('animationend', move); setTimeout(move, 400); // erst nach dem Einblenden steht das Feld still
    const ro = new ResizeObserver(move); ro.observe($('vid')); root.addEventListener('resize', move); document.addEventListener('scroll', move, true);
    vidWatch = () => { ro.disconnect(); root.removeEventListener('resize', move); document.removeEventListener('scroll', move, true); DF.native.send('videoClose'); };
  } else {
    const f = document.createElement('iframe');
    f.src = X.embedUrl(e.vid); f.title = 'Video: ' + e.t; f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin';
    $('vid').append(f);
  }
}
function stopVideo() { if (vidWatch) { vidWatch(); vidWatch = null; } }
/** Von Swift gemeldet: Der Player ließ sich nicht laden. */
function videoFailed() { stopVideo(); if ($('vid')) $('vid').innerHTML = '<p>Das Video lädt gerade nicht. Prüf dein Internet oder öffne es direkt auf YouTube.</p>'; }

/* ---------- Zeichnen und Steuern ---------- */
function render(ctx, a) {
  c = ctx; api = a;
  const host = $('body');
  if (!built) {
    host.innerHTML = `<div class="holo-stage" id="holoStage"></div><svg class="holo-lead" id="holoLead" aria-hidden="true" style="display:none"><path/><circle r="5"/></svg><div class="holo-tip" id="holoTip" hidden></div>
      <div class="body-side"><h1>Körper</h1><p id="bodyIntro"></p><div class="body-q">${icon('search')}<input id="bodyQ" type="search" placeholder="Suchen" aria-label="Muskel, Nerv oder Faszie suchen" autocomplete="off" spellcheck="false"></div><nav class="body-list" id="bodyList" aria-label="Muskeln, Nerven und Faszien"></nav><div class="body-src">Modell: Z-Anatomy, BodyParts3D<br>Lizenz CC BY-SA 4.0, bearbeitet.<br>Gehirn: Anderson Winkler</div></div>
      <aside class="body-card" id="bodyCard" aria-label="Infos zur Auswahl" hidden></aside>
      <div class="body-foot"><div class="body-depth" id="bodyDepth" role="group" aria-label="Ebene"><input type="range" id="bodyLayer" min="0" max="2" step="0.01" value="1" aria-label="Ebene von Faszien über Muskeln bis Nerven"><div class="bd-stops">${NAMES.map((n, i) => `<button type="button" data-action="body-depth" data-v="${i}" tabindex="-1">${n}</button>`).join('')}</div></div><div class="body-tools" id="bodyTools"></div></div>`;
    built = true;
    const range = $('bodyLayer');
    range.addEventListener('input', () => setLayer(Number(range.value)));
    // Losgelassen nahe an einer Raste: einrasten. Dazwischen bleibt die Mischung stehen.
    range.addEventListener('change', () => { const n = Math.round(S.layer); if (Math.abs(S.layer - n) < 0.2) setLayer(n); });
    range.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (d) { e.preventDefault(); setLayer(d > 0 ? Math.floor(S.layer) + 1 : Math.ceil(S.layer) - 1); } });
    $('bodyQ').addEventListener('input', e => { S.q = e.target.value; put($('bodyList'), listHtml()); });
    $('bodyQ').addEventListener('keydown', e => { if (e.key === 'Enter') { const b = $('bodyList').querySelector('.bl'); if (b) b.click(); } if (e.key === 'Escape' && S.q) { e.stopPropagation(); S.q = e.target.value = ''; put($('bodyList'), listHtml()); } });
  }
  put($('bodyList'), listHtml()); tools(); depth();
  const card = $('bodyCard'), sc = card.querySelector('.bc-main'), top = sc ? sc.scrollTop : 0, key = card._key;
  card.hidden = !S.group;
  host.classList.toggle('has-card', !!S.group);
  if (S.group) {
    const act = card.contains(document.activeElement) ? DF.app.focusKey(document.activeElement) : null, openEv = !!card.querySelector('details[open]');
    const h = cardHtml();
    if (card._html !== h) {
      put(card, h); card._key = S.group + S.tab;
      if (key === card._key) { card.querySelector('.bc-main').scrollTop = top; if (openEv && card.querySelector('details')) card.querySelector('details').open = true; }
      if (act) { const f = card.querySelector(act); if (f) f.focus({ preventScroll: true }); }
    }
  } else put(card, '');
  place($('holoStage'), false);
}
const redraw = () => api.render();
function select(group, part, o = {}) {
  const changed = group !== S.group;
  S.group = group; S.part = part || '';
  if (changed || kindOf(group) !== active()) S.layer = stopOf(kindOf(group)); // neue Auswahl immer ganz zeigen, auch aus einer Zwischenstellung
  if (changed) { S.pain = 0; S.side = ''; if (!o.tab) S.tab = 'info'; }
  if (o.tab) S.tab = o.tab;
  if ($('holoTip')) $('holoTip').hidden = true;
  redraw();
  if (holo && (changed || !o.keep)) look();
}
function back() {
  if (!S.group) return false;
  if (S.part) select(S.group, '', { keep: true }); else { S.group = ''; S.tab = 'info'; S.side = ''; redraw(); look(); }
  return true;
}
/** Von außen öffnen (Kachel, Regeneration). */
function open(group, tab) { if (group) { S.group = group; S.part = ''; S.side = ''; S.pain = 0; S.tab = tab || 'info'; S.layer = stopOf(kindOf(group)); } if (holo) holo._placed = false; api.go(); look(0); }
const ACTIONS = {
  'body-retry': () => { tries = 0; renew(); },
  'body-open': el => open(el.dataset.group, today()[el.dataset.group] ? 'pain' : 'info'),
  'body-group': el => select(el.dataset.group, el.dataset.part || ''),
  'body-part': el => select(S.group, S.part === el.dataset.part ? '' : el.dataset.part),
  'body-goto': el => select(el.dataset.group, el.dataset.part || ''),
  'body-depth': el => setLayer(Number(el.dataset.v)),
  'body-video': el => openVideo(el.dataset.id),
  'body-video-close': () => DF.ui.closeModal(),
  'body-video-web': el => { DF.native.open(X.watchUrl(X.EX[el.dataset.id].vid)); DF.ui.closeModal(); },
  'body-source': el => DF.native.open('https://doi.org/' + B.STUDIES[el.dataset.id].doi),
  'body-close': () => { S.part = ''; back(); },
  'body-tab': el => { S.tab = el.dataset.v; redraw(); },
  'body-pattern': el => { S.tab = 'pain'; S.pain = Number(el.dataset.n); redraw(); },
  'body-side': el => { S.side = el.dataset.v; redraw(); look(); },
  'body-pain': el => {
    const n = Number(el.dataset.n), g = S.group, log = c.df.body.log, day = log[c.today] || (log[c.today] = {}), e = day[g] || (day[g] = {});
    if (n) e[el.dataset.side] = n; else delete e[el.dataset.side];
    if (!e.l && !e.r) delete day[g];
    if (!Object.keys(day).length) delete log[c.today];
    api.save(); redraw();
  },
  'body-view': el => { if (!holo) return; holo.spin = false; tools(); if (S.group) holo.focus(el.dataset.v); else holo.flyTo({ yaw: { front: 0, back: Math.PI, side: Math.PI / 2 }[el.dataset.v], pitch: 0.06 }); },
  'body-layer': el => { const v = el.dataset.v; if (v === 'spin') { if (holo) holo.set({ spin: !holo.spin }); } else S[v] = !S[v]; push(); tools(); },
  'body-zoom': el => { if (holo) holo.zoom(Number(el.dataset.v)); },
  'body-reset': () => look()
};
DF.bodyView = { status: () => (holo && holo.ready ? 'bereit' : failed ? 'Fehler: ' + failed : canvas ? 'lädt' : 'aus'), render, place, back, open, setLayer, videoFailed, ACTIONS, state: S, init(a) { api = a; }, ctx(x) { c = x; }, get holo() { return holo; }, get tries() { return tries; }, resized() { push(); look(0); } };
root.addEventListener('resize', () => { if (holo && !holo.mini && canvas.clientWidth) { push(); look(0); } });
})(typeof window !== 'undefined' ? window : globalThis);
