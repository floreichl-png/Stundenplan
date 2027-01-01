/* DayFlow · Startseite: zeichnet die Kacheln, hält sie über Aktualisierungen hinweg am Leben und
   macht sie im Bearbeiten-Modus verschiebbar und in der Größe veränderbar. */
(function (root) {
'use strict';
const DF = root.DF, L = DF.layout, V = DF.views;
const { esc, icon } = DF.ui;
const GAP = 16;
const nodes = new Map(); // id → { el, body, html }
let host = null, api = null, editing = false, last = null, history = [], ro = null, drag = null, width = 0;

function frame(c) {
  const name = c.df.profile.name;
  return `<h1>${esc(DF.ui.greeting(c.now))}${name ? ', ' + esc(name) : ''}</h1><div class="sub"><span>${esc(DF.ui.longDate(c.today))}</span>${V.feedStatus(c)}</div>`;
}
function bar() {
  if (!editing) return '';
  const n = last.df.home.widgets.length;
  return `<div class="edit-bar" role="toolbar" aria-label="Startseite anpassen"><button type="button" class="btn small" data-action="w-gallery">${icon('plus')}Hinzufügen</button><button type="button" class="btn ghost small" data-action="w-templates">${icon('grid')}Vorlagen</button><button type="button" class="btn ghost small" data-action="w-undo"${history.length ? '' : ' disabled'}>${icon('undo')}Rückgängig</button><span class="edit-hint">${n} ${n === 1 ? 'Modul' : 'Module'}. Ziehen zum Verschieben, Ecke unten rechts für die Größe.</span><button type="button" class="btn small" data-action="w-done">${icon('check')}Fertig</button></div>`;
}
const put = (el, html) => { if (el._html !== html) { el.innerHTML = html; el._html = html; } };

/** Ganze Ansicht zeichnen. view = Behälter der App, a = Rückrufe { save }. */
function render(view, c, a) {
  api = a; last = c;
  if (!host || !view.contains(host)) {
    view.innerHTML = '<div class="view-in home"><div class="page-head"><div data-h="title"></div><div class="head-r"><div data-h="player"></div><button type="button" class="btn ghost small" data-action="w-edit"></button></div></div><div data-h="bar"></div><div class="home-grid"></div></div>';
    host = view.firstElementChild; nodes.clear(); width = 0;
    if (ro) ro.disconnect();
    ro = new ResizeObserver(() => requestAnimationFrame(() => { if (!host.isConnected) return; const w = grid().clientWidth; if (w && Math.abs(w - width) > 0.5) arrange(false); }));
    ro.observe(grid());
  }
  host.classList.toggle('editing', editing);
  const q = s => host.querySelector(s);
  put(q('[data-h=title]'), frame(c)); put(q('[data-h=player]'), editing ? '' : V.player(c)); put(q('[data-h=bar]'), bar());
  const btn = q('[data-action=w-edit]'); btn.hidden = editing; put(btn, `${icon('sliders')}Anpassen`);
  sync();
}
const grid = () => host.querySelector('.home-grid');

function overlay(w) {
  const t = L.TYPES[w.type];
  return `<div class="w-over" tabindex="0" role="group" aria-label="${esc(t.title)}, Breite ${L.WIDTH_NAMES[w.w]}. Pfeiltasten verschieben, Plus und Minus ändern die Breite, Entfernen löscht." data-over="${w.id}">
    <div class="w-bar"><span class="w-grip">${icon('grip')}${esc(t.title)}</span><button type="button" class="w-x" data-action="w-remove" data-id="${w.id}" aria-label="${esc(t.title)} entfernen">${icon('x')}</button></div>
    <div class="w-sizes" role="group" aria-label="Breite">${L.WIDTHS.map(n => `<button type="button" data-action="w-width" data-id="${w.id}" data-n="${n}" aria-pressed="${w.w === n}" title="${L.WIDTH_NAMES[n]}" aria-label="Breite ${L.WIDTH_NAMES[n]}"><i style="width:${n / 12 * 100}%"></i></button>`).join('')}</div>
    <span class="w-size" data-resize="${w.id}" title="Ziehen ändert Breite und Höhe, Doppelklick passt die Höhe an den Inhalt an">${icon('corner')}</span></div>`;
}
function sync() {
  const list = last.df.home.widgets, g = grid(), ids = new Set(list.map(w => w.id));
  for (const [id, n] of nodes) if (!ids.has(id)) { n.el.remove(); nodes.delete(id); }
  for (const w of list) {
    let n = nodes.get(w.id);
    if (!n) {
      const el = document.createElement('div'); el.className = 'w enter'; el.dataset.w = w.id;
      const body = document.createElement('div'); body.className = 'w-in'; el.append(body);
      n = { el, body, html: null }; nodes.set(w.id, n); g.append(el);
      setTimeout(() => el.classList.remove('enter'), 450);
    }
    const act = document.activeElement, typing = n.body.contains(act) && /^(TEXTAREA|INPUT)$/.test(act.tagName) && !(act.matches('[data-todo-input]') && !act.value);
    let html; try { html = V.WIDGETS[w.type](last, w); } catch (e) { console.error(e); html = `<section class="card"><div class="empty">${icon('info')}<b>${esc(L.TYPES[w.type].title)}</b><span>Dieses Modul konnte gerade nicht angezeigt werden.</span></div></section>`; }
    if (html !== n.html && !typing) {
      const key = DF.app.focusKey && n.body.contains(act) ? DF.app.focusKey(act) || (act.matches('[data-todo-input]') ? '[data-todo-input]' : null) : null;
      const sc = n.body.firstElementChild ? n.body.firstElementChild.scrollTop : 0;
      n.body.innerHTML = html; n.html = html;
      if (sc) n.body.firstElementChild.scrollTop = sc;
      if (key) { const f = n.body.querySelector(key); if (f) f.focus({ preventScroll: true }); }
    }
    n.body.inert = editing;
    let over = n.el.querySelector(':scope > .w-over');
    if (!editing) { if (over) over.remove(); } else {
      const focus = over && over.contains(document.activeElement) ? (document.activeElement === over ? '' : DF.app.focusKey(document.activeElement)) : null;
      const h = overlay(w);
      if (!over || over._h !== h) { const t = document.createElement('div'); t.innerHTML = h; if (over) over.replaceWith(t.firstElementChild); else n.el.append(t.firstElementChild); over = n.el.querySelector(':scope > .w-over'); over._h = h; if (focus !== null) (focus ? over.querySelector(focus) || over : over).focus({ preventScroll: true }); }
    }
  }
  // Reihenfolge im Dokument = Reihenfolge auf dem Bildschirm (Tastatur, Vorlesen). Während des Ziehens nicht umhängen.
  if (!drag) list.forEach((w, i) => { const el = nodes.get(w.id).el; if (g.children[i] !== el) g.insertBefore(el, g.children[i] || null); });
  let empty = host.querySelector('.home-empty');
  if (!list.length && !empty) { empty = document.createElement('div'); empty.className = 'home-empty empty'; empty.innerHTML = `${icon('grid')}<b>Deine Startseite ist leer</b><span>Füge Module hinzu oder nimm eine Vorlage.</span><div class="inline"><button type="button" class="btn small" data-action="w-gallery">Hinzufügen</button><button type="button" class="btn small ghost" data-action="w-templates">Vorlagen</button></div>`; host.append(empty); }
  else if (list.length && empty) empty.remove();
  arrange(host.classList.contains('ready'));
}

/** Natürliche Höhen messen und Kacheln platzieren. */
function arrange(animate) {
  const g = grid(), total = g.clientWidth;
  if (!total) return;
  width = total;
  const list = last.df.home.widgets, col = (total + GAP) / L.COLS;
  const items = list.map(w => ({ id: w.id, w: L.widthFor(w.w, w.type, total, GAP), fixed: !!w.h, h: w.h * L.UNIT }));
  g.classList.add('measure');
  for (const it of items) nodes.get(it.id).el.style.setProperty('--ww', it.w * col - GAP + 'px');
  for (const it of items) if (!it.fixed) it.h = Math.max(96, Math.ceil(nodes.get(it.id).body.firstElementChild.offsetHeight));
  g.classList.remove('measure');
  const p = L.pack(items, GAP);
  g.classList.toggle('anim', !!animate);
  for (const it of items) {
    const a = p.pos[it.id], el = nodes.get(it.id).el;
    el._r = { x: a.x * col, y: a.y, w: a.w * col - GAP, h: a.h };
    el.style.width = el._r.w + 'px'; el.style.height = a.h + 'px';
    if (!(drag && drag.id === it.id && drag.mode === 'move')) el.style.transform = `translate(${el._r.x}px,${a.y}px)`;
  }
  g.style.height = p.height + 'px';
  host.classList.add('ready');
  if (api.onLayout) api.onLayout();
}

/* ---------- Ändern ---------- */
const copy = l => l.map(w => ({ ...w }));
function change(list, opts = {}) {
  if (!opts.silent) { history.push(copy(last.df.home.widgets)); if (history.length > 40) history.shift(); }
  last.df.home.widgets = list;
  if (!opts.live) api.save();
  put(host.querySelector('[data-h=bar]'), bar());
  sync();
}
const W = () => last.df.home.widgets;
const edit = (id, o, opts) => change(W().map(w => (w.id === id ? { ...w, ...o } : w)), opts);
function reveal(id) {
  const n = nodes.get(id); if (!n) return;
  n.el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  n.el.classList.add('flash'); setTimeout(() => n.el.classList.remove('flash'), 1400);
}
const H = {
  render, reveal,
  get editing() { return editing; },
  setEditing(on) { editing = !!on; if (on) history = []; },
  add(type) { const w = L.create(type, W(), last.df.home.data); if (W().some(x => x.id === w.id) || W().length >= L.MAX) return null; change([...W(), w]); return w.id; },
  remove(id) { change(W().filter(w => w.id !== id)); },
  width(id, n) { edit(id, { w: L.clampW(n) }); },
  template(k) { change(L.fromTemplate(k, last.df.home.data)); },
  undo() { if (!history.length) return; last.df.home.widgets = history.pop(); api.save(); put(host.querySelector('[data-h=bar]'), bar()); sync(); },
  relayout() { if (host && host.isConnected) arrange(true); },
  key(e) {
    const over = e.target.closest && e.target.closest('.w-over');
    if (!editing || !over || e.target !== over) return false;
    const id = over.dataset.over, list = W(), i = list.findIndex(w => w.id === id);
    const act = { ArrowLeft: () => i > 0 && change(L.move(list, id, i - 1)), ArrowUp: () => i > 0 && change(L.move(list, id, i - 1)), ArrowRight: () => i < list.length - 1 && change(L.move(list, id, i + 1)), ArrowDown: () => i < list.length - 1 && change(L.move(list, id, i + 1)),
      '+': () => H.width(id, L.stepWidth(list[i].w, 1)), '-': () => H.width(id, L.stepWidth(list[i].w, -1)), Delete: () => H.remove(id), Backspace: () => H.remove(id) }[e.key];
    if (!act) return false;
    e.preventDefault(); act();
    const n = nodes.get(id); if (n) { const o = n.el.querySelector('.w-over'); if (o) o.focus({ preventScroll: true }); n.el.scrollIntoView({ block: 'nearest' }); }
    return true;
  }
};

/* ---------- Ziehen ---------- */
document.addEventListener('pointerdown', e => {
  if (!editing || e.button !== 0 || !host || !host.isConnected || e.target.closest('[data-action]')) return;
  const over = e.target.closest('.w-over'); if (!over) return;
  const size = e.target.closest('[data-resize]'), id = over.dataset.over, el = nodes.get(id).el, r = el.getBoundingClientRect();
  e.preventDefault(); over.focus({ preventScroll: true });
  drag = { id, el, mode: size ? 'size' : 'move', x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, h: r.height, on: false, before: copy(W()), at: 0, pid: e.pointerId };
});
let scrollRaf = 0;
document.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.pid) return;
  drag.cx = e.clientX; drag.cy = e.clientY;
  if (!drag.on) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
    drag.on = true; drag.el.classList.add(drag.mode === 'move' ? 'lift' : 'sizing'); host.classList.add('dragging');
    if (!scrollRaf) scrollRaf = requestAnimationFrame(autoscroll);
  }
  if (drag.mode === 'move') moveTo(); else sizeTo();
});
function moveTo() {
  const g = grid().getBoundingClientRect(), px = drag.cx - g.left, py = drag.cy - g.top;
  drag.el.style.transform = `translate(${px - drag.dx}px,${py - drag.dy}px)`;
  if (performance.now() - drag.at < 170) return;
  const list = W(), from = list.findIndex(w => w.id === drag.id);
  let hit = null;
  for (const w of list) { if (w.id === drag.id) continue; const r = nodes.get(w.id).el._r; if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) hit = w.id; }
  const own = drag.el._r, home = px >= own.x && px <= own.x + own.w && py >= own.y && py <= own.y + own.h;
  if (home) { drag.over = null; return; }
  let to = -1;
  if (hit) { if (hit === drag.over) return; drag.over = hit; to = list.findIndex(w => w.id === hit); }
  else if (py > grid().clientHeight) to = list.length - 1;
  if (to < 0 || to === from) return;
  drag.at = performance.now();
  change(L.move(list, drag.id, to), { silent: true, live: true });
}
function sizeTo() {
  const total = grid().clientWidth, col = (total + GAP) / L.COLS, w = L.clampW((drag.w + drag.cx - drag.x + GAP) / col);
  const g = grid().getBoundingClientRect(), dy = drag.cy - drag.y, cur = W().find(x => x.id === drag.id);
  const h = Math.abs(dy) < 12 && !drag.tall ? cur.h : (drag.tall = true, L.clampH((drag.cy - g.top - drag.el._r.y) / L.UNIT));
  if (w !== cur.w || h !== cur.h) edit(drag.id, { w, h }, { silent: true, live: true });
}
function autoscroll() {
  scrollRaf = 0;
  if (!drag || !drag.on) return;
  const v = host.parentElement, r = v.getBoundingClientRect(), d = drag.cy < r.top + 70 ? drag.cy - r.top - 70 : drag.cy > r.bottom - 70 ? drag.cy - r.bottom + 70 : 0;
  if (d) { v.scrollTop += Math.max(-14, Math.min(14, d / 4)); if (drag.mode === 'move') moveTo(); }
  scrollRaf = requestAnimationFrame(autoscroll);
}
function end(cancel) {
  if (!drag) return;
  const d = drag; drag = null;
  d.el.classList.remove('lift', 'sizing'); host.classList.remove('dragging');
  if (!d.on) return;
  if (cancel) last.df.home.widgets = d.before;
  else if (JSON.stringify(d.before) !== JSON.stringify(W())) { history.push(d.before); api.save(); }
  put(host.querySelector('[data-h=bar]'), bar()); sync();
}
document.addEventListener('pointerup', e => { if (drag && e.pointerId === drag.pid) end(false); });
document.addEventListener('pointercancel', () => end(true));
document.addEventListener('dblclick', e => { const s = editing && e.target.closest && e.target.closest('[data-resize]'); if (s) edit(s.dataset.resize, { h: 0 }); });
H.cancelDrag = () => { if (!drag || !drag.on) return false; end(true); return true; };
DF.home = H;
})(typeof window !== 'undefined' ? window : globalThis);
