/* DayFlow · 3D-Hologramm des Körpers (WebGL 2, ohne Bibliothek).
   Zeichnet Skelett, Muskeln, Nerven, Faszien und Haut aus assets/body, lässt sich drehen, zoomen und anklicken.
   Ebene: H.layer von 0 (Faszien) über 1 (Muskeln) bis 2 (Nerven), stufenlos. Dazwischen wandert eine Schnittkante vom Kopf zu den Füßen: oben die tiefere, unten die äußere Lage.
   Eine Instanz je Leinwand: `DF.body3d.create(canvas, { mini, onHover, onPick })`. */
(function (root) {
'use strict';
const DF = root.DF = root.DF || {};
const DIR = 'assets/body/';
const FOV = 0.5, TAU = Math.PI * 2, IDS = 512; // IDS = Platz für Kennungen in der Zustandstextur
const kindAt = l => (l < 0.5 ? 'fascia' : l > 1.5 ? 'nerve' : 'muscle');
let loading = null;

/** Modell einmal laden, alle Ansichten teilen es. */
function load() {
  if (!loading) {
    loading = Promise.all([fetch(DIR + 'body.json').then(r => { if (!r.ok) throw new Error('Modell fehlt'); return r.json(); }), fetch(DIR + 'body.bin').then(r => { if (!r.ok) throw new Error('Modell fehlt'); return r.arrayBuffer(); })])
      .then(([meta, buf]) => ({ meta, buf }))
      .catch(e => { loading = null; throw e; });
  }
  return loading;
}

/* ---------- Matrizen (spaltenweise) ---------- */
function perspective(fovy, aspect, near, far, ox, oy) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, -ox, -oy, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}
function mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
function lookAt(eye, target) {
  let z = eye.map((v, i) => v - target[i]); const zl = Math.hypot(...z); z = z.map(v => v / zl);
  let x = [z[2], 0, -z[0]]; const xl = Math.hypot(...x) || 1; x = x.map(v => v / xl);
  const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  const d = v => -(v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1]);
}

/* ---------- Schattierer ---------- */
/* Leuchtendes wird addiert. Deckkraft = hellster Farbwert, sonst verschluckt der Browser das Licht über der leeren Bühne. */
const GLOW = 'vec4 glow(vec3 c){ return vec4(c, clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0)); }\n';
const VS = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 aPos; layout(location=1) in uint aId; layout(location=2) in vec3 aNor;
uniform mat4 uVP; uniform vec3 uMin, uSize, uEye; uniform sampler2D uState; uniform int uPass; uniform float uGrow;
out vec3 vPos, vNor; flat out vec4 vState; flat out uint vId;
void main(){
  vec3 p = uMin + aPos * uSize + normalize(aNor) * uGrow; vPos = p; vNor = aNor; vId = aId;
  vState = texelFetch(uState, ivec2(int(aId), 0), 0);
  gl_Position = uVP * vec4(p, 1.0);
  if (uPass >= 11) { vec4 q = uVP * vec4(p + normalize(uEye - p) * 0.005, 1.0); gl_Position.z = q.z / q.w * gl_Position.w; } // Faszie gewinnt knapp gegen Knochen und Muskel, auf denen sie liegt
  // r: 0 = ausgeblendet, <0.5 = Geist, sonst fest
  bool ghost = vState.r < 0.5, hidden = vState.r < 0.1;
  if ((uPass == 1 && ghost) || (uPass == 2 && (!ghost || hidden)) || (uPass == 4 && ghost) || (uPass == 6 && (!ghost || hidden)) || (uPass == 5 && vState.g < 0.5) || (uPass >= 11 && ghost)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const FS = `#version 300 es
precision highp float; precision highp int;
in vec3 vPos, vNor; flat in vec4 vState; flat in uint vId;
uniform vec3 uKey, uEye, uHolo, uAccent, uPain, uDeep, uNerve, uFascia; uniform int uPass; uniform float uTime, uSkin, uFocus, uCut, uAmt, uVeil;
uniform vec4 uZone; // Schmerzzone: Achse, von, bis, Stärke
out vec4 o;
${GLOW}float grain(vec3 p){ // weiches Rauschen, 0 bis 1
  return 0.5 + 0.25 * (sin(p.x * 61.0 + 2.1 * sin(p.y * 47.0 + p.z * 31.0)) + sin(p.y * 83.0 + 1.7 * sin(p.z * 59.0 - p.x * 37.0)));
}
float cutAt(float c){ return c * 1.12 - 0.06 - 0.97 * clamp(vPos.y / 1.75, 0.0, 1.0) - 0.03 * grain(vPos); } // über 0 = noch da
void main(){
  // uCut 1 = ganz da, 0 = weg. Die Kante leuchtet. Nerven und Röntgenbild (7 bis 10) füllen genau das Gegenstück.
  float edge = 0.0, k = cutAt(uCut); bool inner = uPass >= 7 && uPass <= 10;
  if (inner ? k >= 0.0 : k < 0.0) discard;
  if (uCut < 0.999 && !inner) edge = smoothstep(0.016, 0.0, k);
  float veil = uVeil > 0.0 && cutAt(uVeil) > 0.0 ? 1.0 : 0.0; // liegt hier noch Faszie darüber?
  if (uPass == 11) { o = vec4(0.0); return; } // Faszie: nur Tiefe
  if (uPass == 4 || uPass == 6) { o = vec4(float(vId & 255u) / 255.0, float(vId >> 8u) / 255.0, 0.0, 1.0); return; }
  vec3 V = normalize(uEye - vPos), N = normalize(vNor);
  float nv = dot(N, V); if (nv < 0.0) { N = -N; nv = -nv; }
  float rim = pow(1.0 - nv, 2.2);
  float key = max(dot(N, normalize(V * 0.75 + uKey)), 0.0);
  float line = 0.93 + 0.07 * sin(vPos.y * 1500.0);
  float d = fract(vPos.y * 0.42 - uTime * 0.09); float sweep = smoothstep(0.05, 0.0, abs(d - 0.5)) * 0.32;
  if (uPass == 0) { // Skelett
    vec3 c = mix(uDeep, uHolo, 0.24 + 0.4 * key) * (0.45 + 0.75 * key) + uHolo * rim * 0.42;
    o = vec4(mix(c, uDeep, max(uFocus * 0.55, veil * 0.5)) * line + uHolo * edge * 0.5, 1.0); return;
  }
  if (uPass == 3) { float a = pow(1.0 - nv, 3.0) * 0.5 + 0.008 + sweep * 0.12; o = glow(uHolo * a * uSkin * uAmt * line); return; }
  // g: über 0.5 = gewählt, um 0.4 = gehört zur Auswahl (zum Beispiel vom gewählten Nerv versorgt)
  float sel = step(0.5, vState.g), link = step(0.3, vState.g) * (1.0 - sel), hot = vState.b, hover = vState.a, dim = vState.r < 0.5 ? 1.0 : 0.0;
  if (uPass == 7 || uPass == 8) { // Röntgenblick auf Muskeln (7) und Knochen (8), wenn die Nerven dran sind
    float a = pow(1.0 - nv, uPass == 8 ? 1.8 : 3.0) * (uPass == 8 ? 0.30 : 0.13) + 0.004, l = max(link, sel);
    o = glow((mix(uHolo, uAccent, l) * a * (1.0 + l * 2.2) + uAccent * l * 0.05 + uPain * hot * (0.05 + a)) * uAmt * line); return;
  }
  if (uPass == 9 || uPass == 10) { // Nerven: Strang (9) und Schein (10), ein Impuls läuft nach unten
    vec3 nc = mix(uNerve, uAccent, max(sel, link)); float live = 1.0 - dim * 0.78;
    float run = fract(vPos.y * 1.3 + uTime * 0.42 + float(vId) * 0.381), pulse = smoothstep(0.90, 0.985, run) * (1.0 - smoothstep(0.985, 1.0, run));
    if (uPass == 10) { o = glow(nc * pow(nv, 1.6) * (0.10 + 0.10 * max(sel, link) + 0.28 * pulse + 0.2 * hover) * live * uAmt); return; }
    vec3 c = mix(uDeep, nc, 0.34 + 0.66 * key) * (0.72 + 0.35 * key) + nc * rim * 0.35 + mix(nc, vec3(1.0), 0.6) * pulse * 0.55 + nc * hover * 0.4;
    o = vec4(mix(uDeep * 1.4, c, live), 1.0); return;
  }
  if (uPass == 12) { // Faszie: perlmuttfarbene Hülle mit feinem Fasergitter
    vec3 fc = mix(uFascia, uAccent, max(sel, link * 0.7));
    float a1 = vPos.y * 1700.0 + (vPos.x + vPos.z) * 1000.0, a2 = vPos.y * 1700.0 - (vPos.x + vPos.z) * 1000.0;
    float fine = 1.0 - smoothstep(0.6, 2.4, fwidth(a1) + fwidth(a2)); // aus der Ferne ausblenden, sonst flimmert es
    float weave = mix(0.5, max(pow(0.5 + 0.5 * sin(a1), 3.0), pow(0.5 + 0.5 * sin(a2), 3.0)), fine);
    float sheen = pow(max(dot(N, normalize(V + uKey)), 0.0), 18.0);
    vec3 c = mix(uDeep, fc, 0.30 + 0.70 * key) * (0.84 + 0.20 * weave) + fc * rim * 0.45 + vec3(1.0) * sheen * 0.22 + fc * sweep * 0.35 + fc * hover * 0.25;
    o = vec4((c + fc * edge * 0.9) * line, min(0.96, 0.54 + 0.14 * weave + 0.34 * rim + 0.30 * sel + edge)); return;
  }
  if (uPass == 2) { // Geist: nur Kontur
    float a = pow(1.0 - nv, 2.4) * 0.34 + 0.012;
    o = glow((mix(uHolo, uAccent, link) * a * (1.0 + link) + uPain * hot * (0.10 + a)) * (1.0 + hover * 1.4) * uAmt * line); return;
  }
  vec3 tint = mix(uHolo, uAccent, max(sel, link * 0.3));
  float shade = 0.02 + 1.12 * pow(key, 2.1);
  vec3 c = mix(uDeep, tint, shade * (0.70 + 0.16 * sel)) + tint * rim * (0.50 + 0.15 * sel);
  c += tint * sweep * (0.25 + 0.75 * key);
  c = mix(c, uPain * (0.35 + 0.85 * key) + uPain * rim * 0.6, hot * 0.82);
  if (uZone.w > 0.0 && vState.g > 0.9) {
    float t = uZone.x < 0.5 ? vPos.y : abs(vPos.x);
    float soft = (uZone.z - uZone.y) * 0.35 + 0.006;
    float m = smoothstep(uZone.y - soft, uZone.y + soft, t) * (1.0 - smoothstep(uZone.z - soft, uZone.z + soft, t));
    float pulse = 0.80 + 0.20 * sin(uTime * 3.6);
    c = mix(c, uPain * (0.45 + 0.8 * key) + vec3(1.0, 0.75, 0.55) * rim * 0.55, m * uZone.w * pulse);
  }
  c += tint * hover * (0.16 + 0.35 * rim);
  if (uPass == 5) { o = glow(tint * (rim * 0.55 + 0.16)); return; } // Auswahl scheint durch Knochen und Muskeln
  c = mix(c, uDeep, veil * 0.42) + uHolo * edge * 0.9; // unter den Faszien liegen die Muskeln im Schatten
  o = vec4(c * line, 1.0);
}`;
const FLOOR_VS = `#version 300 es
layout(location=0) in vec2 aP; uniform mat4 uVP; uniform float uR; uniform vec2 uC; out vec2 vP;
void main(){ vP = aP; gl_Position = uVP * vec4(aP.x * uR + uC.x, -0.004, aP.y * uR + uC.y, 1.0); }`;
const FLOOR_FS = `#version 300 es
precision highp float; in vec2 vP; uniform vec3 uHolo; uniform float uTime; out vec4 o;
${GLOW}float ring(float r, float at, float w){ return smoothstep(w, 0.0, abs(r - at)); }
void main(){
  float r = length(vP), a = atan(vP.y, vP.x);
  float g = ring(r, 0.50, 0.008) * 0.9 + ring(r, 0.62, 0.004) * 0.6 + ring(r, 0.92, 0.006) * 0.35;
  g += ring(r, 0.56, 0.022) * step(0.55, fract(a * 9.0 / 3.14159 + uTime * 0.05)) * 0.5;
  g += ring(r, 0.77, 0.03) * step(0.93, fract(a * 36.0 / 3.14159)) * 0.6;
  g += ring(r, fract(uTime * 0.11), 0.03) * (1.0 - fract(uTime * 0.11)) * 0.28;
  g += exp(-r * 4.2) * 0.32;
  o = glow(uHolo * g * smoothstep(1.0, 0.8, r));
}`;
const DUST_VS = `#version 300 es
layout(location=0) in vec4 aD; uniform mat4 uVP; uniform float uTime, uPx; out float vA;
void main(){ float y = fract(aD.y + uTime * aD.w * 0.02); float r = 0.18 + aD.z * 0.42, a = aD.x * 6.2832 + uTime * 0.03;
  gl_Position = uVP * vec4(cos(a) * r, y * 1.8, sin(a) * r + 0.02, 1.0); gl_PointSize = uPx * (0.6 + aD.w); vA = sin(y * 3.1416) * (0.2 + 0.5 * aD.w); }`;
const DUST_FS = `#version 300 es
precision highp float; in float vA; uniform vec3 uHolo; out vec4 o;
${GLOW}void main(){ float d = length(gl_PointCoord - 0.5); o = glow(uHolo * vA * smoothstep(0.5, 0.0, d)); }`;

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('Hologramm-Shader: ' + gl.getShaderInfoLog(sh));
    gl.attachShader(p, sh);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('Hologramm-Shader: ' + gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
  return { p, u };
}
function rgb(css, fallback) {
  const m = /^#([0-9a-f]{6})$/i.exec(String(css || '').trim());
  const h = m ? m[1] : fallback;
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
}
const calm = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
const wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const ease = t => 1 - Math.pow(1 - t, 3);

function create(canvas, opts = {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
  // Ohne nutzbare Grafikkarte (z. B. in virtuellen Macs) liefert WebKit einen Kontext, der sofort verloren ist
  if (!gl || gl.isContextLost()) return null;
  const H = {
    ready: false, mini: !!opts.mini, meta: null, items: [], error: '',
    yaw: opts.yaw || 0.35, pitch: 0.06, dist: 4.1, target: [0, 0.87, 0],
    skin: true, bones: true, deep: false, spin: !calm(), group: '', part: '', side: '', hover: 0, heat: {}, zone: null, inset: [0, 0, 0],
    layer: 1, now: 1, links: null // layer = Ziel des Reglers, now = gezeichneter Stand, links = Schlüssel, die zur Auswahl gehören
  };
  const HOME = { dist: 4.1, target: [0, 0.87, 0] };
  let R = null, raf = 0, dirty = true, last = 0, time = 0, fly = null, pickDirty = true, state = null, colors = null, running = false, destroyed = false, onScreen = true, framed = '', idleAt = 0;

  function setup(model) {
    if (gl.isContextLost()) throw new Error('Grafik gerade nicht verfügbar');
    const { meta, buf } = model;
    H.meta = meta;
    H.items = meta.items.map((it, i) => { const p = DF.bodyParts.byKey[it[0]] || DF.bodyLayers.byKey[it[0]]; return { id: i + 1, key: it[0], side: it[1], lo: it.slice(2, 5), hi: it.slice(5, 8), group: p.group, kind: p.layer || 'muscle', deep: p.deep, part: p }; });
    { // Punkt auf der Oberfläche, der der Mitte am nächsten liegt: dort setzt die Linie zur Karte an
      const P = new Uint16Array(buf, 0, meta.vertices * 6), size = meta.max.map((v, i) => v - meta.min[i]), best = H.items.map(() => 9);
      for (let i = 0; i < P.length; i += 6) { const it = H.items[P[i + 3] - 1]; if (!it) continue; let d = 0; const q = [0, 1, 2].map(k => meta.min[k] + P[i + k] / 65535 * size[k]); for (let k = 0; k < 3; k++) d += (q[k] - (it.lo[k] + it.hi[k]) / 2) ** 2; if (d < best[it.id - 1]) { best[it.id - 1] = d; it.at = q; } }
    }
    state = new Uint8Array(IDS * 4);
    R = { main: program(gl, VS, FS), floor: program(gl, FLOOR_VS, FLOOR_FS), dust: program(gl, DUST_VS, DUST_FS) };
    R.vao = gl.createVertexArray(); gl.bindVertexArray(R.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(buf, 0, meta.vertices * 12), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, true, 12, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 1, gl.UNSIGNED_SHORT, 12, 6);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.BYTE, true, 12, 8);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(buf, meta.vertices * 12, meta.indices * 4), gl.STATIC_DRAW);
    R.quad = gl.createVertexArray(); gl.bindVertexArray(R.quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    R.dustVao = gl.createVertexArray(); gl.bindVertexArray(R.dustVao);
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(Array.from({ length: 90 * 4 }, rnd)), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    R.state = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, R.state);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, IDS, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    R.fbo = gl.createFramebuffer(); R.fboTex = gl.createTexture(); R.fboDepth = gl.createRenderbuffer(); R.fw = 0;
    H.ready = true; H.error = '';
    theme(); sync();
  }
  function theme() {
    const css = getComputedStyle(document.documentElement);
    colors = { holo: rgb(css.getPropertyValue('--holo'), '7fdcff'), accent: rgb(css.getPropertyValue('--holo-sel'), 'd0ef91'), pain: rgb(css.getPropertyValue('--holo-pain'), 'ff6a4d'), deep: rgb(css.getPropertyValue('--holo-deep'), '071a24'), nerve: rgb(css.getPropertyValue('--holo-nerve'), 'ffc94d'), fascia: rgb(css.getPropertyValue('--holo-fascia'), 'e8ded2') };
    invalidate();
  }

  /* ---------- Zustand je Muskel → Textur ---------- */
  const sideOk = it => !H.side || !it.side || it.side === H.side;
  function sync() {
    if (!H.ready) return;
    for (const it of H.items) {
      const o = it.id * 4, inGroup = !!H.group && it.group === H.group && sideOk(it);
      const sel = inGroup && (!H.part || H.part === it.key), link = !inGroup && !!H.links && H.links.has(it.key) && sideOk(it);
      let r = 255;
      if (H.group) r = inGroup || link ? 255 : 90; else if (H.deep && !it.deep && it.kind !== 'nerve') r = 90;
      // Oberflächliche Muskeln der Gruppe zurücknehmen, damit ein gewählter tiefer Muskel sichtbar ist
      if (inGroup && H.part && !sel && !it.deep && DF.bodyParts.byKey[H.part].deep) r = 90;
      state[o] = r;
      state[o + 1] = sel ? (H.zone && H.zone.keys && !H.part && !H.zone.keys.includes(it.key) ? 190 : 255) : link ? 100 : 0;
      state[o + 2] = Math.round(255 * Math.min(1, heatOf(it) / 3));
      state[o + 3] = it.id === H.hover || (H.hover && !H.group && hoverMate(it)) ? 255 : 0;
    }
    gl.bindTexture(gl.TEXTURE_2D, R.state);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, IDS, 1, gl.RGBA, gl.UNSIGNED_BYTE, state);
    pickDirty = true; invalidate();
  }
  function heatOf(it) { const h = H.heat[it.group]; if (!h) return 0; return it.side === 'l' ? h.l || 0 : it.side === 'r' ? h.r || 0 : Math.max(h.l || 0, h.r || 0); }
  function hoverMate(it) { const h = H.items[H.hover - 1]; return h && h.group === it.group && h.side === it.side; }

  /* ---------- Kamera ---------- */
  function eye() { const c = Math.cos(H.pitch); return [H.target[0] + Math.sin(H.yaw) * c * H.dist, H.target[1] + Math.sin(H.pitch) * H.dist, H.target[2] + Math.cos(H.yaw) * c * H.dist]; }
  /** Der Körper steht mittig in der freien Fläche: inset = verdeckte Pixel links, rechts und unten. */
  function matrices(w, h) {
    const shift = (H.inset[0] - H.inset[1]) / Math.max(1, canvas.clientWidth);
    const e = eye();
    return { vp: mul(perspective(FOV, w / h, 0.05, 20, shift, (H.inset[2] || 0) / Math.max(1, canvas.clientHeight)), lookAt(e, H.target)), eye: e };
  }
  function fit(size, wide) {
    const w = Math.max(80, canvas.clientWidth - H.inset[0] - H.inset[1]), h = Math.max(80, canvas.clientHeight), t = Math.tan(FOV / 2);
    return Math.max(size / 2 / t * h / Math.max(80, h - (H.inset[2] || 0)), wide / 2 / t * h / w);
  }
  function home() { return { dist: Math.max(fit(1.95, 0.86), 2), target: HOME.target.slice() }; }
  function flyTo(to, ms) {
    const from = { yaw: H.yaw, pitch: H.pitch, dist: H.dist, target: H.target.slice() };
    const goal = { yaw: to.yaw === undefined ? from.yaw : from.yaw + wrap(to.yaw - from.yaw), pitch: to.pitch === undefined ? from.pitch : to.pitch, dist: to.dist || from.dist, target: to.target || from.target };
    if (calm() || ms === 0) { Object.assign(H, goal); fly = null; } else fly = { from, goal, t: 0, ms: ms || 900 };
    pickDirty = true; invalidate();
  }
  function box(items) { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const it of items) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], it.lo[k]); hi[k] = Math.max(hi[k], it.hi[k]); } return { lo, hi }; }
  const VIEW = { front: 0, back: Math.PI, side: null };
  function focus(view, ms) {
    if (!H.group) { flyTo({ ...home(), pitch: 0.06, yaw: view }, ms); return; }
    let items = H.items.filter(it => it.group === H.group && sideOk(it) && (!H.part || it.key === H.part));
    if (!items.length) return;
    // Arme und Hände liegen weit auseinander: dann nur eine Seite nah zeigen
    const left = items.filter(it => it.side === 'l');
    framed = !H.side && left.length && Math.min(...left.map(it => Math.min(Math.abs(it.lo[0]), Math.abs(it.hi[0])))) > 0.12 ? 'l' : '';
    if (framed) items = left;
    const b = box(items), size = b.hi.map((v, i) => v - b.lo[i]);
    const c = b.hi.map((v, i) => (v + b.lo[i]) / 2), wide = Math.max(size[0], size[2] * 0.8) + 0.16;
    const lean = (H.side || framed) === 'l' ? 0.45 : H.side === 'r' ? -0.45 : 0.3;
    let yaw = VIEW[view];
    if (yaw === null) yaw = H.side === 'r' ? -1.25 : 1.25; else if (yaw !== undefined) yaw += view === 'back' ? -lean : lean;
    flyTo({ yaw, pitch: 0.05, target: c, dist: Math.min(4.4, Math.max(0.8, fit(Math.max(size[1] * 1.5, 0.3), wide) + size[2] / 2)) }, ms);
  }

  /* ---------- Zeichnen ---------- */
  function resize() {
    const dpr = Math.min(2, root.devicePixelRatio || 1), w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; pickDirty = true; dirty = true; }
  }
  /** Strichstärke der Nerven: aus der Ferne dicker, damit auch dünne Äste zu sehen sind. */
  const thick = () => Math.min(0.0022, Math.max(0.0003, H.dist * 0.00052));
  const range = (k) => gl.drawElements(gl.TRIANGLES, H.meta.ranges[k][1], gl.UNSIGNED_INT, H.meta.ranges[k][0] * 4);
  function common(M) {
    const { u } = R.main, m = H.meta;
    gl.useProgram(R.main.p); gl.bindVertexArray(R.vao);
    gl.uniformMatrix4fv(u.uVP, false, M.vp); gl.uniform3fv(u.uMin, m.min); gl.uniform3fv(u.uSize, m.max.map((v, i) => v - m.min[i]));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.state); gl.uniform1i(u.uState, 0);
    gl.uniform1f(u.uGrow, 0); gl.uniform1f(u.uCut, 1); gl.uniform1f(u.uAmt, 1); gl.uniform1f(u.uVeil, 0);
  }
  function draw() {
    resize();
    if (!H.ready || canvas.clientWidth < 2) return;
    const M = matrices(canvas.width, canvas.height), { u } = R.main;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    common(M);
    gl.uniform3fv(u.uEye, M.eye); gl.uniform3f(u.uKey, 0.5 * Math.cos(H.yaw), 0.62, -0.5 * Math.sin(H.yaw)); gl.uniform3fv(u.uHolo, colors.holo); gl.uniform3fv(u.uAccent, colors.accent); gl.uniform3fv(u.uPain, colors.pain); gl.uniform3fv(u.uDeep, colors.deep); gl.uniform3fv(u.uNerve, colors.nerve); gl.uniform3fv(u.uFascia, colors.fascia);
    gl.uniform1f(u.uTime, time); gl.uniform1f(u.uSkin, H.group ? 0.45 : 1); gl.uniform1f(u.uFocus, H.group ? 1 : 0);
    gl.uniform4fv(u.uZone, zoneUniform());
    const fas = Math.min(1, Math.max(0, 1 - H.now)), ner = Math.min(1, Math.max(0, H.now - 1)), kind = H.group ? (H.items.find(it => it.group === H.group) || {}).kind : '';
    const pass = (n, k, cut = 1, amt = 1, grow = 0) => { gl.uniform1i(u.uPass, n); gl.uniform1f(u.uCut, cut); gl.uniform1f(u.uAmt, amt); gl.uniform1f(u.uGrow, grow); range(k); };
    gl.uniform1f(u.uVeil, fas);
    if (H.bones && ner < 1) pass(0, 'bone', 1 - ner);
    if (ner < 1) pass(1, 'muscle', 1 - ner);
    if (ner > 0) pass(9, 'nerve', 1 - ner, 1, thick());
    if (fas > 0) { // erst nur die Tiefe, dann die Farbe: so scheint genau eine Lage durch, nicht viele übereinander
      gl.colorMask(false, false, false, false); pass(11, 'fascia', fas, 1, 0.0008); gl.colorMask(true, true, true, true);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      pass(12, 'fascia', fas, 1, 0.0008);
    }
    // Leuchtende Teile: aufhellen statt stumpf addieren, sonst brennen viele Lagen (Fuß, Hand) weiß aus. Tiefe nur prüfen.
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (ner > 0) {
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
      pass(10, 'nerve', 1 - ner, 1, thick() * 3.2);
      pass(7, 'muscle', 1 - ner); if (H.bones) pass(8, 'bone', 1 - ner);
      gl.disable(gl.CULL_FACE);
    }
    if ((H.group || H.deep) && ner < 1) pass(2, 'muscle', 1 - ner, 1 - fas * 0.6);
    if ((H.group || H.deep) && fas > 0) pass(2, 'fascia', fas, 0.7);
    if (kind) { // MAX statt Addieren: viele Lagen übereinander (Fuß, Hand) sollen nicht weiß ausbrennen
      gl.disable(gl.DEPTH_TEST); gl.blendEquation(gl.MAX); pass(5, kind, 1, 1, kind === 'nerve' ? thick() : 0); gl.blendEquation(gl.FUNC_ADD); gl.enable(gl.DEPTH_TEST);
    }
    gl.uniform1f(u.uGrow, 0); gl.uniform1f(u.uCut, 1);
    if (H.skin) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.uniform1i(u.uPass, 3); range('skin'); gl.disable(gl.CULL_FACE); }
    if (!H.group) {
      const f = R.floor; gl.useProgram(f.p); gl.bindVertexArray(R.quad);
      gl.uniformMatrix4fv(f.u.uVP, false, M.vp); gl.uniform1f(f.u.uR, 0.62); gl.uniform2f(f.u.uC, 0, 0.02); gl.uniform3fv(f.u.uHolo, colors.holo); gl.uniform1f(f.u.uTime, time);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    const q = R.dust; gl.useProgram(q.p); gl.bindVertexArray(R.dustVao);
    gl.uniformMatrix4fv(q.u.uVP, false, M.vp); gl.uniform1f(q.u.uTime, time); gl.uniform1f(q.u.uPx, 2.6 * canvas.width / Math.max(1, canvas.clientWidth)); gl.uniform3fv(q.u.uHolo, colors.holo);
    gl.drawArrays(gl.POINTS, 0, 90);
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }
  function zoneUniform() {
    if (!H.zone || !H.group) return [0, 0, 0, 0];
    const items = H.items.filter(it => it.group === H.group && (H.part ? it.key === H.part : !H.zone.keys || H.zone.keys.includes(it.key))), b = box(items);
    if (!items.length) return [0, 0, 0, 0];
    if (H.zone.axis === 'x') { // 0 = Körpermitte, 1 = außen
      const lo = Math.min(...items.map(it => Math.min(Math.abs(it.lo[0]), Math.abs(it.hi[0])))), hi = Math.max(...items.map(it => Math.max(Math.abs(it.lo[0]), Math.abs(it.hi[0]))));
      return [1, lo + (hi - lo) * H.zone.from, lo + (hi - lo) * H.zone.to, 0.95];
    }
    const h = b.hi[1] - b.lo[1];
    return [0, b.lo[1] + h * H.zone.from, b.lo[1] + h * H.zone.to, 0.95]; // 0 = unten, 1 = oben
  }

  /* ---------- Anklicken: Kennung je Bildpunkt ---------- */
  function pickAt(x, y) {
    if (!H.ready) return null;
    const s = 0.5, w = Math.max(1, Math.round(canvas.clientWidth * s)), h = Math.max(1, Math.round(canvas.clientHeight * s));
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbo);
    if (R.fw !== w || R.fh !== h) {
      gl.bindTexture(gl.TEXTURE_2D, R.fboTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.bindRenderbuffer(gl.RENDERBUFFER, R.fboDepth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, R.fboTex, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, R.fboDepth);
      R.fw = w; R.fh = h; pickDirty = true;
    }
    if (pickDirty) {
      const M = matrices(w, h);
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
      common(M);
      // Anklicken lässt sich die Ebene, bei der der Regler steht. Mit Auswahl: erst die übrigen Teile, dann davor die gewählte Gruppe. So lässt sich direkt weiterklicken.
      const k = kindAt(H.layer); if (k === 'nerve') gl.uniform1f(R.main.u.uGrow, thick() * 2);
      if (H.group) { gl.uniform1i(R.main.u.uPass, 6); range(k); gl.clear(gl.DEPTH_BUFFER_BIT); }
      gl.uniform1i(R.main.u.uPass, 4); range(k); gl.bindVertexArray(null);
      pickDirty = false;
    }
    const px = Math.round(x * s), py = Math.round(h - y * s), r = 3, W = r * 2 + 1, out = new Uint8Array(W * W * 4);
    gl.readPixels(px - r, py - r, W, W, gl.RGBA, gl.UNSIGNED_BYTE, out);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    let best = 0, bd = 99; // nächster Treffer im kleinen Umkreis, damit auch schmale Sehnen gut zu treffen sind
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const o = (j * W + i) * 4, id = out[o] + out[o + 1] * 256, d = Math.hypot(i - r, j - r); if (id && d < bd) { bd = d; best = id; } }
    return best ? H.items[best - 1] : null;
  }
  /** Bildschirmpunkt (CSS-Pixel in der Leinwand) der Auswahl, für die Verbindungslinie zur Karte. */
  function anchor() {
    if (!H.ready || !H.group) return null;
    let items = H.items.filter(it => it.group === H.group && sideOk(it) && (!H.part || it.key === H.part));
    if (!items.length) return null;
    const M = matrices(canvas.clientWidth, canvas.clientHeight), pts = items.filter(it => !items.some(o => o.side === 'l') || it.side !== 'r');
    const pr = p => { const v = M.vp, x = v[0] * p[0] + v[4] * p[1] + v[8] * p[2] + v[12], y = v[1] * p[0] + v[5] * p[1] + v[9] * p[2] + v[13], w = v[3] * p[0] + v[7] * p[1] + v[11] * p[2] + v[15]; return [(x / w + 1) / 2 * canvas.clientWidth, (1 - y / w) / 2 * canvas.clientHeight]; };
    const a = [pts, framed ? [] : items.filter(it => it.side === 'r')].filter(l => l.length).map(l => { const b = box(l), c = b.lo.map((v, i) => (v + b.hi[i]) / 2), far = it => it.at.reduce((s, v, i) => s + (v - c[i]) ** 2, 0); return pr(l.reduce((p, q) => (far(q) < far(p) ? q : p)).at); });
    return a.sort((p, q) => q[0] - p[0])[0];
  }

  /* ---------- Bildschleife: läuft nur, solange etwas zu sehen und zu bewegen ist ---------- */
  function invalidate() { dirty = true; kick(); }
  function visible() { return !destroyed && canvas.isConnected && !document.hidden && onScreen && canvas.clientWidth > 1; }
  function kick() { if (!running && visible()) { running = true; last = 0; raf = requestAnimationFrame(frame); } }
  function frame(t) {
    if (!visible()) { running = false; return; }
    const still = calm(), slow = H.mini || t - idleAt > 1500, gap = last ? t - last : 16;
    if (fly || dirty || !slow || gap >= 32) { // dirty bleibt an, solange der Regler nachläuft
      const dt = Math.min(100, gap) / 1000; last = t;
      if (!still) time += dt;
      if (fly) {
        fly.t = Math.min(1, fly.t + dt * 1000 / fly.ms); const k = ease(fly.t), { from: a, goal: b } = fly;
        H.yaw = a.yaw + (b.yaw - a.yaw) * k; H.pitch = a.pitch + (b.pitch - a.pitch) * k; H.dist = a.dist + (b.dist - a.dist) * k; H.target = a.target.map((v, i) => v + (b.target[i] - v) * k);
        if (fly.t >= 1) fly = null; pickDirty = true;
      } else if (H.spin && !still && !H.group && !drag && !over) { H.yaw += dt * 0.22; pickDirty = true; }
      if (H.now !== H.layer) { const d = H.layer - H.now; H.now = still || Math.abs(d) < 0.004 ? H.layer : H.now + d * (1 - Math.exp(-dt * 9)); dirty = true; } else dirty = false;
      draw();
      if (opts.onFrame) opts.onFrame(H);
    }
    if (still && !dirty && !fly) { running = false; return; }
    raf = requestAnimationFrame(frame);
  }

  /* ---------- Bedienung ---------- */
  let drag = null, moved = 0, over = false;
  const local = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function setHover(it, e) {
    const id = it ? it.id : 0;
    if (id !== H.hover) { H.hover = id; canvas.style.cursor = it ? 'pointer' : 'grab'; sync(); }
    if (opts.onHover) opts.onHover(it, e ? local(e) : null);
  }
  {
    canvas.style.cursor = 'grab'; canvas.style.touchAction = 'none'; let hoverRaf = 0;
    // Unter dem Zeiger steht der Körper still, damit man die Stelle auch trifft
    canvas.addEventListener('pointerenter', () => { over = true; });
    canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey }; moved = 0; fly = null; idleAt = performance.now(); canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => {
      idleAt = performance.now();
      if (!drag) { if (!hoverRaf) hoverRaf = requestAnimationFrame(() => { hoverRaf = 0; if (!drag && visible()) setHover(pickAt(...local(e)), e); }); return; }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
      if (moved < 5) return;
      H.spin = false; if (opts.onSpin) opts.onSpin(false);
      setHover(null); canvas.style.cursor = 'grabbing';
      if (drag.pan) {
        const k = H.dist * Math.tan(FOV / 2) * 2 / Math.max(1, canvas.clientHeight);
        H.target = [H.target[0] - Math.cos(H.yaw) * dx * k, Math.min(1.75, Math.max(0, H.target[1] + dy * k)), H.target[2] + Math.sin(H.yaw) * dx * k];
      } else { H.yaw -= dx * 0.008; H.pitch = Math.min(1.35, Math.max(-1.1, H.pitch + dy * 0.006)); }
      pickDirty = true; invalidate();
    });
    canvas.addEventListener('pointerup', e => { const was = drag; drag = null; canvas.style.cursor = 'grab'; if (was && moved < 5 && e.button === 0 && opts.onPick) opts.onPick(pickAt(...local(e))); });
    canvas.addEventListener('pointercancel', () => { drag = null; });
    canvas.addEventListener('pointerleave', () => { over = false; if (!drag) setHover(null); });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('wheel', e => { if (H.mini) return; e.preventDefault(); idleAt = performance.now(); zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? 0.012 : 0.0035))); }, { passive: false });
  }
  function zoom(f, smooth) { const d = Math.min(6, Math.max(0.45, (fly ? fly.goal.dist : H.dist) * f)); if (smooth) flyTo({ dist: d }, 260); else { fly = null; H.dist = d; pickDirty = true; invalidate(); } }
  const ro = root.ResizeObserver ? new ResizeObserver(() => { invalidate(); if (!H.group && !drag && H.ready) { Object.assign(H, home()); pickDirty = true; } }) : null;
  if (ro) ro.observe(canvas);
  // Außerhalb des sichtbaren Bereichs (weggescrollte Kachel) steht das Bild still und braucht keinen Strom
  const io = root.IntersectionObserver ? new IntersectionObserver(l => { onScreen = l[l.length - 1].isIntersecting; if (onScreen) invalidate(); }) : null;
  if (io) io.observe(canvas);
  const onVis = () => invalidate();
  document.addEventListener('visibilitychange', onVis);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); H.ready = false; if (!destroyed && opts.onState) opts.onState(); });
  canvas.addEventListener('webglcontextrestored', () => load().then(m => { if (destroyed) return; setup(m); if (opts.onState) opts.onState(); }).catch(() => {}));

  H.promise = load().then(m => { if (!destroyed) { setup(m); Object.assign(H, home()); invalidate(); } return H; }).catch(e => { H.error = String((e && e.message) || e); throw e; });
  H.promise.catch(() => {});
  Object.assign(H, {
    set(o, jump) { Object.assign(H, o); if (jump) H.now = H.layer; sync(); }, kind: () => kindAt(H.layer), focus, zoom: f => zoom(f, true), flyTo, theme, anchor, pickAt, invalidate, home: ms => flyTo({ ...home(), pitch: 0.06 }, ms),
    destroy() { destroyed = true; cancelAnimationFrame(raf); if (ro) ro.disconnect(); if (io) io.disconnect(); document.removeEventListener('visibilitychange', onVis); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
  });
  return H;
}
DF.body3d = { create, load, kindAt };
})(typeof window !== 'undefined' ? window : globalThis);
