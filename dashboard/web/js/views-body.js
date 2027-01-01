/* DayFlow · Ansicht „Körper“: Hologramm als Bühne, links die Muskelgruppen, rechts die Infokarte.
   Die Leinwand gibt es nur einmal. Sie wandert zwischen dieser Ansicht und der Kachel auf der Startseite. */
(function (root) {
'use strict';
const DF = root.DF, I = DF.bodyInfo, P = DF.bodyParts, V = DF.views;
const { esc, icon, WD } = DF.ui;
const S = { group: '', part: '', side: '', tab: 'info', pain: 0, q: '', deep: false, skin: true, bones: true };
let holo = null, canvas = null, failed = '', api = null, c = null, built = false;
const $ = id => document.getElementById(id);
const put = (el, html) => { if (el && el._html !== html) { el.innerHTML = html; el._html = html; } };
const today = () => c.df.body.log[c.today] || {};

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
  canvas.setAttribute('aria-label', 'Drehbares 3D-Modell des Körpers. Alle Muskelgruppen stehen auch in der Liste.');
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
  if (mini) holo.set({ group: '', part: '', side: '', zone: null, deep: false, skin: true, bones: true, inset: [0, 0], heat: today() });
  else push();
  if (was !== mini || !holo._placed) { holo._placed = true; if (mini) holo.spin = !matchMedia('(prefers-reduced-motion: reduce)').matches; look(0); }
}
/** Steht die Karte rechts neben dem Körper (und nicht darunter)? */
function docked() { const card = $('bodyCard'); return !!S.group && !!card && !card.hidden && card.offsetLeft > canvas.clientWidth * 0.45; }
function pains() { return S.group ? I.GROUPS[S.group].pains : []; }
function push() {
  if (!holo) return;
  const w = canvas.clientWidth, side = document.querySelector('.body-side'), card = $('bodyCard'), z = S.tab === 'pain' && S.group ? pains()[S.pain].zone : null;
  holo.set({ group: S.group, part: S.part, side: S.side, deep: S.deep, skin: S.skin, bones: S.bones, zone: z || null, heat: S.group ? {} : today(), inset: [side ? side.offsetWidth : 0, docked() ? w - card.offsetLeft + 8 : 0] });
}
function look(ms) { if (holo && holo.ready) { if (!holo.mini && S.group) holo.focus(I.GROUPS[S.group].view, ms); else holo.home(ms); } }
function pick(it) {
  if (holo.mini) { open(it ? it.group : ''); return; }
  if (!it) { back(); return; }
  if (it.group === S.group) select(S.group, S.part === it.key ? '' : it.key, { keep: true });
  else select(it.group, '');
}
function hover(it, xy) {
  const t = $('holoTip'); if (!t || holo.mini) return;
  if (!it || !xy) { t.hidden = true; return; }
  put(t, `<b>${esc(it.part.de)}</b><span>${esc(I.GROUPS[it.group].title)}${it.side ? (it.side === 'l' ? ', links' : ', rechts') : ''}</span>`);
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
function listHtml() {
  const log = today();
  const item = (g, part) => {
    const G = I.GROUPS[g], p = part && P.byKey[part], pain = log[g] ? Math.max(log[g].l || 0, log[g].r || 0) : 0, on = S.group === g && (part ? S.part === part : !S.part || !S.q);
    return `<button type="button" class="bl${on ? ' on' : ''}" data-action="body-group" data-group="${g}"${part ? ` data-part="${part}"` : ''}${on ? ' aria-current="true"' : ''}><span>${esc(p ? p.de : G.title)}<small>${esc(p ? G.title : G.sub)}</small></span>${pain ? `<i class="pd p${pain}" title="Schmerz heute: ${I.PAIN[pain]}"></i>` : ''}</button>`;
  };
  if (S.q.trim()) { const r = I.search(S.q, P.PARTS); return r.length ? r.map(x => item(x.group, x.part)).join('') : '<p class="bl-none">Nichts gefunden. Versuch es mit „Wade“ oder „Bizeps“.</p>'; }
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
function evidence(G) {
  return `<details class="more ev"><summary>Woher kommt das?</summary>${G.evidence.map(e => `<p><b>${esc(e.source)}</b> ${esc(e.text)}</p>`).join('')}<p>${G.evidence.length ? 'Studien aus deiner Sprint-Datenbank, dort meist nur als Kurzfassung ausgewertet. Übrige Tipps: allgemeines Trainingswissen.' : esc(G.note)} Schmerzbilder in Anlehnung an gesundheitsinformation.de (IQWiG).</p></details>`;
}
function cardHtml() {
  const G = I.GROUPS[S.group], part = S.part && P.byKey[S.part], parts = P.ofGroup(S.group), mid = parts.every(p => p.mid);
  let main;
  if (S.tab === 'regen') {
    main = `<ol class="regen">${G.regen.map(([t, x]) => `<li><b>${esc(t)}</b><p>${esc(x)}</p></li>`).join('')}</ol><p class="note">Baue das ein, wenn der Muskel müde ist. Bei Schmerz zuerst das Schmerzbild ansehen.</p>${evidence(G)}`;
  } else if (S.tab === 'pain') {
    const p = G.pains[S.pain];
    main = `<div class="pchips" role="group" aria-label="Schmerzbild wählen">${G.pains.map((x, i) => `<button type="button" class="pc l-${x.level}" data-action="body-pattern" data-n="${i}" aria-pressed="${i === S.pain}"><i></i>${esc(x.label)}</button>`).join('')}</div>
      <div class="pat"><span class="lvtag l-${p.level}">${icon(p.level === 'ok' ? 'check' : p.level === 'sos' ? 'alert' : 'info')}${I.LEVELS[p.level]}</span>
      <h4>So fühlt es sich an</h4><p>${esc(p.feel)}</p><h4>Was dahinterstecken kann</h4><p>${esc(p.cause)}</p><h4>Was jetzt hilft</h4><ul>${p.help.map(h => `<li>${esc(h)}</li>`).join('')}</ul><h4>Zum Arzt, wenn</h4><p>${esc(p.doctor)}</p></div>
      ${painLog(G)}<p class="note">Das ist eine Orientierung, keine Diagnose und keine Freigabe zum Training.</p>${evidence(G)}`;
  } else {
    main = `${part ? `<div class="part"><b>${esc(part.de)}</b><em>${esc(part.la)}</em><p>${esc(part.fn)}</p><button type="button" class="btn quiet small" data-action="body-group" data-group="${S.group}">${icon('left')}Ganze Gruppe</button></div>` : `<p class="lead-p">${esc(G.text)}</p>`}
      <h4>Muskeln</h4><div class="mchips">${parts.map(p => `<button type="button" class="mc" data-action="body-part" data-part="${p.key}" aria-pressed="${p.key === S.part}">${esc(p.de)}</button>`).join('')}</div>
      <h4>Regeneration</h4><div class="mini-r"><p><b>${esc(G.regen[0][0])}.</b> ${esc(G.regen[0][1])}</p><button type="button" class="btn quiet small" data-action="body-tab" data-v="regen">Alle Tipps ${icon('right')}</button></div>
      <h4>Schmerzbild: Was spürst du?</h4><div class="pchips">${G.pains.map((x, i) => `<button type="button" class="pc l-${x.level}" data-action="body-pattern" data-n="${i}" aria-pressed="false"><i></i>${esc(x.label)}</button>`).join('')}</div>${evidence(G)}`;
  }
  return `<div class="bc-h"><div><small>${esc(G.sub)}</small><h2>${esc(G.title)}</h2></div><button type="button" class="icon-btn" data-action="body-close" aria-label="Auswahl schließen">${icon('x')}</button></div>
    <div class="bc-seg">${seg('Bereich', [['body-tab', 'info', 'Überblick', S.tab === 'info'], ['body-tab', 'regen', 'Regeneration', S.tab === 'regen'], ['body-tab', 'pain', 'Schmerz', S.tab === 'pain']])}${mid ? '' : seg('Seite', [['body-side', 'l', 'Links', S.side === 'l'], ['body-side', '', 'Beide Seiten', !S.side], ['body-side', 'r', 'Rechts', S.side === 'r']])}</div>
    <div class="bc-main">${main}</div>`;
}
function tools() {
  if (!built || !c) return;
  const t = (v, label, on) => `<button type="button" class="ht" data-action="body-layer" data-v="${v}" aria-pressed="${on}">${label}</button>`, b = (v, label) => `<button type="button" class="ht" data-action="body-view" data-v="${v}">${label}</button>`;
  put($('bodyTools'), `<div class="hts" role="group" aria-label="Blickrichtung">${b('front', 'Vorn')}${b('side', 'Seite')}${b('back', 'Hinten')}</div><div class="hts" role="group" aria-label="Ebenen">${t('skin', 'Haut', S.skin)}${t('bones', 'Knochen', S.bones)}${t('deep', 'Tiefe Muskeln', S.deep)}${t('spin', 'Drehen', !!(holo && holo.spin))}</div><div class="hts" role="group" aria-label="Zoom"><button type="button" class="ht i" data-action="body-zoom" data-v="0.8" aria-label="Näher">${icon('plus')}</button><button type="button" class="ht i" data-action="body-zoom" data-v="1.25" aria-label="Weiter weg">${icon('minus')}</button><button type="button" class="ht i" data-action="body-reset" aria-label="Ansicht zurücksetzen">${icon('refresh')}</button></div>`);
}

/* ---------- Zeichnen und Steuern ---------- */
function render(ctx, a) {
  c = ctx; api = a;
  const host = $('body');
  if (!built) {
    host.innerHTML = `<div class="holo-stage" id="holoStage"></div><svg class="holo-lead" id="holoLead" aria-hidden="true" style="display:none"><path/><circle r="5"/></svg><div class="holo-tip" id="holoTip" hidden></div>
      <div class="body-side"><h1>Körper</h1><p>Klick auf einen Muskel oder such ihn hier.</p><div class="body-q">${icon('search')}<input id="bodyQ" type="search" placeholder="Muskel suchen" aria-label="Muskel suchen" autocomplete="off" spellcheck="false"></div><nav class="body-list" id="bodyList" aria-label="Muskelgruppen"></nav><div class="body-src">Modell: Z-Anatomy, BodyParts3D<br>Lizenz CC BY-SA 4.0, bearbeitet</div></div>
      <aside class="body-card" id="bodyCard" aria-label="Infos zum Muskel" hidden></aside><div class="body-tools" id="bodyTools"></div>`;
    built = true;
    $('bodyQ').addEventListener('input', e => { S.q = e.target.value; put($('bodyList'), listHtml()); });
    $('bodyQ').addEventListener('keydown', e => { if (e.key === 'Enter') { const b = $('bodyList').querySelector('.bl'); if (b) b.click(); } if (e.key === 'Escape' && S.q) { e.stopPropagation(); S.q = e.target.value = ''; put($('bodyList'), listHtml()); } });
  }
  put($('bodyList'), listHtml()); tools();
  const card = $('bodyCard'), sc = card.querySelector('.bc-main'), top = sc ? sc.scrollTop : 0, key = card._key;
  card.hidden = !S.group;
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
function open(group, tab) { if (group) { S.group = group; S.part = ''; S.side = ''; S.pain = 0; S.tab = tab || 'info'; } if (holo) holo._placed = false; api.go(); look(0); }
const ACTIONS = {
  'body-retry': () => { tries = 0; renew(); },
  'body-open': el => open(el.dataset.group, today()[el.dataset.group] ? 'pain' : 'info'),
  'body-group': el => select(el.dataset.group, el.dataset.part || ''),
  'body-part': el => select(S.group, S.part === el.dataset.part ? '' : el.dataset.part),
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
DF.bodyView = { status: () => (holo && holo.ready ? 'bereit' : failed ? 'Fehler: ' + failed : canvas ? 'lädt' : 'aus'), render, place, back, open, ACTIONS, state: S, init(a) { api = a; }, ctx(x) { c = x; }, get holo() { return holo; }, get tries() { return tries; }, resized() { push(); look(0); } };
root.addEventListener('resize', () => { if (holo && !holo.mini && canvas.clientWidth) { push(); look(0); } });
})(typeof window !== 'undefined' ? window : globalThis);
