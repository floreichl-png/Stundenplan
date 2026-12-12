/* DayFlow · Bausteine für die Oberfläche: Escaping, Formate, Meter, Chips, Meldungen, Dialoge, Konfetti. */
(function (root) {
'use strict';
const DF = root.DF = root.DF || {};

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ESC[c]);
const icon = (id, cls) => `<svg class="ic${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const nf = (n, digits = 0) => Number(n).toLocaleString('de-DE', { maximumFractionDigits: digits, minimumFractionDigits: digits });
const pad = n => String(n).padStart(2, '0');
const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const WD_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const MON_SHORT = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];

function parseKey(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); }
const time = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
const wdOf = k => (parseKey(k).getDay() + 6) % 7;
const longDate = k => { const d = parseKey(k); return `${WD_LONG[wdOf(k)]}, ${d.getDate()}. ${MON[d.getMonth()]}`; };
const midDate = k => { const d = parseKey(k); return `${d.getDate()}. ${MON[d.getMonth()]}`; };
const shortDate = k => { const d = parseKey(k); return `${d.getDate()}. ${MON_SHORT[d.getMonth()]}`; };
const dotDate = k => `${k.slice(8, 10)}.${k.slice(5, 7)}.`;
function inDays(n) { return n === 0 ? 'heute' : n === 1 ? 'morgen' : n === 2 ? 'übermorgen' : `in ${n} Tagen`; }
function duration(min) {
  min = Math.max(0, Math.round(min));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${pad(m)} min` : `${h} h`;
}
function greeting(now) {
  const h = now.getHours();
  return h < 5 ? 'Gute Nacht' : h < 11 ? 'Guten Morgen' : h < 17 ? 'Hallo' : h < 22 ? 'Guten Abend' : 'Gute Nacht';
}
function plural(n, one, many) { return `${nf(n)} ${n === 1 ? one : many}`; }

/** Fortschrittsbalken (role=meter). */
function meter(value, max, opts = {}) {
  const v = Math.max(0, Number(value) || 0), m = Math.max(0, Number(max) || 0);
  const ratio = m ? Math.min(1, v / m) : 0;
  const over = opts.over && m && v > m * 1.08;
  return `<div class="meter${opts.thin ? ' thin' : ''}${over ? ' over' : ''}" role="meter" aria-valuemin="0" aria-valuemax="${m}" aria-valuenow="${Math.round(v)}"${opts.label ? ` aria-label="${esc(opts.label)}"` : ''}><i style="width:${(ratio * 100).toFixed(1)}%"></i></div>`;
}
function chip(kind, text, iconId) { return `<span class="chip${kind ? ' ' + kind : ''}">${iconId ? icon(iconId) : ''}${esc(text)}</span>`; }

/* ---------- Meldungen ---------- */
function toast(text, opts = {}) {
  const host = document.getElementById('toasts');
  if (!host) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = (opts.icon ? icon(opts.icon) : '') + `<span>${esc(text)}</span>` + (opts.xp ? `<span class="xp-tag">+${nf(opts.xp)} XP</span>` : '');
  host.append(el);
  while (host.children.length > 3) host.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, opts.ms || 3600);
}
/** Kleine „+10 XP“ über einem Element. */
function fly(target, text) {
  if (!target || !target.getBoundingClientRect) return;
  const r = target.getBoundingClientRect(), el = document.createElement('div');
  el.className = 'fly'; el.textContent = text;
  el.style.left = Math.round(r.left + r.width / 2 - 18) + 'px';
  el.style.top = Math.round(r.top - 6) + 'px';
  document.body.append(el);
  setTimeout(() => el.remove(), 1200);
}

/* ---------- Dialog ---------- */
let modalClose = null;
function modal(html, opts = {}) {
  const back = document.getElementById('modal');
  back.innerHTML = `<div class="modal${opts.cls ? ' ' + opts.cls : ''}" role="dialog" aria-modal="true"${opts.label ? ` aria-label="${esc(opts.label)}"` : ''}>${html}</div>`;
  back.hidden = false;
  modalClose = opts.onClose || null;
  const first = back.querySelector('[autofocus],input,button.btn');
  if (first) setTimeout(() => first.focus(), 30);
  return back.firstElementChild;
}
function closeModal() {
  const back = document.getElementById('modal');
  if (!back || back.hidden) return false;
  back.hidden = true; back.innerHTML = '';
  const cb = modalClose; modalClose = null;
  if (cb) cb();
  return true;
}
function modalOpen() { const b = document.getElementById('modal'); return !!(b && !b.hidden); }

/* ---------- Tooltip (für die XP-Übersicht) ---------- */
let tipEl = null;
function tip(target, html) {
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'tip'; tipEl.setAttribute('role', 'tooltip'); document.body.append(tipEl); }
  tipEl.innerHTML = html; tipEl.hidden = false;
  const r = target.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  let x = r.left + r.width / 2 - w / 2, y = r.top - h - 8;
  if (y < 8) y = r.bottom + 8;
  x = Math.max(8, Math.min(innerWidth - w - 8, x));
  tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px';
}
function untip() { if (tipEl) tipEl.hidden = true; }

/* ---------- Konfetti (dezent, entfällt bei reduzierter Bewegung) ---------- */
function confetti() {
  if (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas'); c.className = 'confetti';
  const dpr = root.devicePixelRatio || 1;
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  document.body.append(c);
  const ctx = c.getContext('2d'); ctx.scale(dpr, dpr);
  const css = getComputedStyle(document.documentElement);
  const colors = ['--accent', '--accent2', '--warn', '--exam'].map(v => css.getPropertyValue(v).trim() || '#d0ef91');
  const P = Array.from({ length: 90 }, () => ({
    x: innerWidth / 2 + (Math.random() - .5) * 160, y: innerHeight * .42,
    vx: (Math.random() - .5) * 11, vy: -Math.random() * 11 - 4, r: Math.random() * 5 + 3,
    a: Math.random() * Math.PI, va: (Math.random() - .5) * .3, c: colors[Math.floor(Math.random() * colors.length)]
  }));
  const t0 = performance.now();
  (function frame(t) {
    const k = (t - t0) / 1400;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of P) {
      p.vy += .32; p.x += p.vx; p.y += p.vy; p.vx *= .99; p.a += p.va;
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k); ctx.translate(p.x, p.y); ctx.rotate(p.a);
      ctx.fillStyle = p.c; ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore();
    }
    if (k < 1) requestAnimationFrame(frame); else c.remove();
  })(t0);
}

DF.ui = { esc, icon, nf, pad, WD, WD_LONG, MON, parseKey, time, wdOf, longDate, midDate, shortDate, dotDate, inDays, duration, greeting, plural, meter, chip, toast, fly, modal, closeModal, modalOpen, tip, untip, confetti };
})(typeof window !== 'undefined' ? window : globalThis);
