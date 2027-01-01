// Baut das 3D-Körpermodell der App (web/assets/body/body.bin + body.json) aus Z-Anatomy.
// Quelle: npm-Paket @authorod/svitylo-3d-anatomy-data@1.2.0 (Z-Anatomy, CC BY-SA 4.0, abgeleitet von BodyParts3D).
//   mkdir /tmp/koerper && cd /tmp/koerper && npm init -y && npm i --ignore-scripts meshoptimizer@1.3.0 @authorod/svitylo-3d-anatomy-data@1.2.0
//   node dashboard/tools/build_body.mjs /tmp/koerper/node_modules
// Auswählen, je Teil zusammenfassen, Punkte verschmelzen, vereinfachen, glatte Normalen, 16-Bit-Koordinaten.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '..', 'web', 'assets', 'body');
const mods = path.resolve(process.argv[2] || 'node_modules');
const { MeshoptDecoder, MeshoptSimplifier } = await import(pathToFileURL(path.join(mods, 'meshoptimizer/index.js')).href);
await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const REL = path.join(mods, '@authorod/svitylo-3d-anatomy-data/releases/1.2.0');
const { PARTS } = createRequire(import.meta.url)('../web/js/body-parts.js');
const { PARTS: LAYERS } = createRequire(import.meta.url)('../web/js/body-layers.js');
const manifest = JSON.parse(fs.readFileSync(path.join(REL, 'manifest.json'), 'utf8'));
const structs = new Map(manifest.structures.filter(s => s.meshes).map(s => [s.id.split('.').pop() + '@' + s.system, s]));

/* ---------- GLB lesen ---------- */
const cache = new Map();
function readChunk(chunk) {
  if (cache.has(chunk.id)) return cache.get(chunk.id);
  const b = fs.readFileSync(path.join(REL, chunk.files.standard.path)), n = b.readUInt32LE(12);
  const j = JSON.parse(b.slice(20, 20 + n)), bin = b.subarray(28 + n);
  const view = i => {
    const v = j.bufferViews[i], e = v.extensions.EXT_meshopt_compression, out = new Uint8Array(e.count * e.byteStride);
    MeshoptDecoder.decodeGltfBuffer(out, e.count, e.byteStride, bin.subarray(e.byteOffset || 0, (e.byteOffset || 0) + e.byteLength), e.mode, e.filter);
    return { data: out, stride: e.byteStride };
  };
  const node = j.nodes[0], prim = j.meshes[0].primitives[0];
  const pa = j.accessors[prim.attributes.POSITION], pv = view(pa.bufferView), dv = new DataView(pv.data.buffer);
  const pos = new Float32Array(pa.count * 3);
  for (let i = 0; i < pa.count; i++) for (let k = 0; k < 3; k++) {
    const off = i * pv.stride + (pa.byteOffset || 0) + k * (pa.componentType === 5126 ? 4 : 2);
    const raw = pa.componentType === 5126 ? dv.getFloat32(off, true) : Math.max(-1, dv.getInt16(off, true) / 32767);
    pos[i * 3 + k] = raw * node.scale[k] + node.translation[k];
  }
  const ia = j.accessors[prim.attributes._ID], iv = view(ia.bufferView), idv = new DataView(iv.data.buffer);
  const ids = new Uint32Array(ia.count);
  for (let i = 0; i < ia.count; i++) ids[i] = idv.getUint16(i * iv.stride, true);
  const xa = j.accessors[prim.indices], xv = view(xa.bufferView);
  const idx = xa.componentType === 5123 ? new Uint16Array(xv.data.buffer) : new Uint32Array(xv.data.buffer);
  const tris = new Map();
  for (let t = 0; t < xa.count; t += 3) { const id = ids[idx[t]]; if (!tris.has(id)) tris.set(id, []); tris.get(id).push(idx[t], idx[t + 1], idx[t + 2]); }
  const r = { pos, tris, meshStart: node.extras.meshStart };
  cache.set(chunk.id, r);
  return r;
}
function triangles(meshIndex) {
  const chunk = manifest.chunks.find(c => meshIndex >= c.meshStart && meshIndex < c.meshStart + c.meshCount);
  const c = readChunk(chunk), list = c.tris.get(meshIndex) || c.tris.get(meshIndex - c.meshStart) || [];
  return list.map(i => [c.pos[i * 3], c.pos[i * 3 + 1], c.pos[i * 3 + 2]]);
}

/** Alle Ecken eines Teils. Linke Teile („…_l“) sind in der Quelle gespiegelt, ihre Flächen zeigen nach innen: Reihenfolge umdrehen. */
function cornersOf(st) {
  const list = st.meshes.flatMap(triangles);
  if (/_l$/.test(st.id)) for (let i = 0; i < list.length; i += 3) [list[i + 1], list[i + 2]] = [list[i + 2], list[i + 1]];
  return list;
}

/* ---------- Teile vereinfachen ---------- */
function build(corners, ratio, error) {
  const map = new Map(), pos = [], idx = [];
  for (const p of corners) {
    const k = p.map(v => Math.round(v * 20000)).join();
    let i = map.get(k);
    if (i === undefined) { i = pos.length / 3; map.set(k, i); pos.push(...p); }
    idx.push(i);
  }
  let tri = [];
  for (let i = 0; i < idx.length; i += 3) if (idx[i] !== idx[i + 1] && idx[i + 1] !== idx[i + 2] && idx[i] !== idx[i + 2]) tri.push(idx[i], idx[i + 1], idx[i + 2]);
  const P = new Float32Array(pos);
  const target = Math.max(120, Math.floor(tri.length / 3 * ratio)) * 3;
  if (target < tri.length) tri = Array.from(MeshoptSimplifier.simplify(new Uint32Array(tri), P, 3, target, error, ['ErrorAbsolute'])[0]);
  const N = new Float64Array(P.length);
  for (let i = 0; i < tri.length; i += 3) {
    const [a, b, c] = [tri[i] * 3, tri[i + 1] * 3, tri[i + 2] * 3];
    const u = [0, 1, 2].map(k => P[b + k] - P[a + k]), v = [0, 1, 2].map(k => P[c + k] - P[a + k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const o of [a, b, c]) for (let k = 0; k < 3; k++) N[o + k] += n[k];
  }
  const used = new Map(), outP = [], outN = [], outI = [];
  for (const i of tri) {
    let q = used.get(i);
    if (q === undefined) {
      q = used.size; used.set(i, q);
      const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1;
      for (let k = 0; k < 3; k++) { outP.push(P[i * 3 + k]); outN.push(N[i * 3 + k] / l); }
    }
    outI.push(q);
  }
  return { pos: outP, nor: outN, idx: outI };
}

const chunks = [], stats = { muscle: 0, nerve: 0, fascia: 0, bone: 0, skin: 0 };
function add(kind, corners, ratio, error, meta) {
  const m = build(corners, ratio, error);
  if (!m.idx.length) throw new Error('leer: ' + JSON.stringify(meta));
  stats[kind] += m.idx.length / 3;
  chunks.push({ kind, ...meta, ...m });
}
const missing = [];
for (const p of PARTS) for (const side of p.mid ? [''] : ['l', 'r']) {
  const corners = [];
  for (const s of p.src) {
    const st = structs.get((side ? s + '_' + side : s) + '@muscular');
    if (!st) { missing.push(s + '_' + side); continue; }
    for (const t of cornersOf(st)) corners.push(t);
  }
  add('muscle', corners, 0.32, 0.0008, { key: p.key, side });
}
// Nerven und Faszien: „/…/“ = alle passenden Namen, „name@system“ = aus einem anderen System, sonst mit Seitenkürzel
for (const p of LAYERS) for (const side of p.mid ? [''] : ['l', 'r']) {
  const sys = p.layer === 'nerve' ? 'nervous' : 'muscular', corners = [];
  for (const s of p.src) {
    const [name, from = sys] = s.split('@');
    const found = s[0] === '/' ? [...structs].filter(([k]) => k.endsWith('@' + sys) && new RegExp(s.slice(1, -1)).test(k.split('@')[0])).map(x => x[1])
      : [structs.get((side ? name + '_' + side : name) + '@' + from) || (side === 'r' && structs.get(name + '@' + from))].filter(Boolean);
    if (!found.length) { missing.push(name + '_' + side); continue; }
    for (const st of found) for (const t of cornersOf(st)) corners.push(t);
  }
  // Nerven sind dünn: kleinere Abweichung erlaubt, sonst werden sie eckig. Das Großhirn ist dicht und verträgt mehr.
  const big = corners.length > 60000;
  add(p.layer, corners, p.layer === 'fascia' ? 0.6 : big ? 0.24 : 0.6, p.layer === 'fascia' ? 0.0006 : big ? 0.0012 : 0.0003, { key: p.key, side });
}
if (missing.length) throw new Error('Nicht gefunden: ' + missing.join(', '));
const skipSkin = /hair|eyelash|nail|perionyx|urogenital|anal_region/;
const skipBone = /_cells_|sinus_|malleus|incus|stapes|cartilage_l$|cartilage_r$|septal|vomer|ethmoid|lacrimal|conch|palatine/;
for (const s of manifest.structures) {
  if (!s.meshes || !['skeletal', 'regions'].includes(s.system)) continue;
  const bone = s.system === 'skeletal';
  if ((bone ? skipBone : skipSkin).test(s.id) && !/costal_cartilage/.test(s.id)) continue;
  (bone ? (globalThis.bones ||= []) : (globalThis.skin ||= [])).push(s);
}
for (const s of globalThis.bones) { const c = cornersOf(s); if (c.length) add('bone', c, 0.3, 0.0008, { key: '', side: '' }); }
{ let c = []; for (const s of globalThis.skin) c = c.concat(cornersOf(s)); add('skin', c, 0.55, 0.0008, { key: '', side: '' }); }

/* ---------- Schreiben ---------- */
const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
for (const c of chunks) for (let i = 0; i < c.pos.length; i++) { min[i % 3] = Math.min(min[i % 3], c.pos[i]); max[i % 3] = Math.max(max[i % 3], c.pos[i]); }
const nv = chunks.reduce((a, c) => a + c.pos.length / 3, 0), ni = chunks.reduce((a, c) => a + c.idx.length, 0);
// Punkte: 3×uint16 Ort, uint16 Kennung, 3×int8 Normale, 1 Füllbyte = 12 Byte; danach uint32-Indizes
const buf = Buffer.alloc(nv * 12 + ni * 4);
const items = [], ranges = {};
let v0 = 0, i0 = 0, id = 0;
for (const kind of ['bone', 'muscle', 'nerve', 'fascia', 'skin']) {
  const start = i0;
  for (const c of chunks.filter(x => x.kind === kind)) {
    const n = c.pos.length / 3, myId = c.key ? ++id : 0, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < n; i++) {
      const o = (v0 + i) * 12;
      for (let k = 0; k < 3; k++) {
        const p = c.pos[i * 3 + k];
        lo[k] = Math.min(lo[k], p); hi[k] = Math.max(hi[k], p);
        buf.writeUInt16LE(Math.round((p - min[k]) / (max[k] - min[k]) * 65535), o + k * 2);
        buf.writeInt8(Math.round(c.nor[i * 3 + k] * 127), o + 8 + k);
      }
      buf.writeUInt16LE(myId, o + 6);
    }
    for (let i = 0; i < c.idx.length; i++) buf.writeUInt32LE(v0 + c.idx[i], nv * 12 + (i0 + i) * 4);
    if (myId) items.push([c.key, c.side, ...lo.concat(hi).map(x => +x.toFixed(4))]);
    v0 += n; i0 += c.idx.length;
  }
  ranges[kind] = [start, i0 - start];
}
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'body.bin'), buf);
fs.writeFileSync(path.join(OUT, 'body.json'), JSON.stringify({ format: 1, vertices: nv, indices: ni, min, max, ranges, items }));
console.log({ nv, tris: ni / 3, mb: (buf.length / 1e6).toFixed(2), stats, items: items.length, min, max });
