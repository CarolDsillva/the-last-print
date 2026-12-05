// stlEdgesToGlb.mjs - the crisp outline of a binary STL: its sharp edges (faces meeting at more
// than --angle degrees, plus open boundaries) as thin square tubes, in a GLB for Lens Studio.
// Same axes, pivot and units as tools/stlToGlb.mjs, so the outline lines up with that mesh exactly.
// No dependencies. Usage: node tools/stlEdgesToGlb.mjs <in.stl> <out.glb> [--angle=30] [--radius=0.35]
//   --radius is the tube half-width in mm (0.35 mm -> a 0.7 mm line at true size).
import fs from 'fs';

const args = process.argv.slice(2);
const [inPath, outPath] = args.filter(a => !a.startsWith('--'));
const opt = (k, d) => { const a = args.find(x => x.startsWith(`--${k}=`)); return a ? Number(a.split('=')[1]) : d; };
const ANGLE = opt('angle', 30), R = opt('radius', 0.35);
if (!inPath || !outPath) { console.error('usage: node tools/stlEdgesToGlb.mjs <in.stl> <out.glb> [--angle=30] [--radius=0.35]'); process.exit(1); }
const b = fs.readFileSync(inPath);
const n = b.readUInt32LE(80);
if (84 + n * 50 !== b.length) { console.error('not a binary STL'); process.exit(1); }

const map = (x, y, z) => [y, z, x];
const tris = [];
const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < n; i++) {
  const o = 84 + i * 50;
  const t = [];
  for (let k = 0; k < 3; k++) {
    const p = map(b.readFloatLE(o + 12 + k * 12), b.readFloatLE(o + 16 + k * 12), b.readFloatLE(o + 20 + k * 12));
    for (let j = 0; j < 3; j++) { mn[j] = Math.min(mn[j], p[j]); mx[j] = Math.max(mx[j], p[j]); }
    t.push(p);
  }
  tris.push(t);
}
const off = [-(mn[0] + mx[0]) / 2, -mn[1], -(mn[2] + mx[2]) / 2];

// weld vertices, collect edges -> face normals
const key = p => p.map(v => Math.round(v * 1000)).join(',');
const verts = new Map(); const vlist = [];
const vid = p => { const k = key(p); if (!verts.has(k)) { verts.set(k, vlist.length); vlist.push(p); } return verts.get(k); };
const edges = new Map();
const sub = (a, c) => a.map((x, j) => x - c[j]);
const cross = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
const norm = a => { const L = Math.hypot(...a) || 1; return a.map(x => x / L); };
for (const t of tris) {
  const p = t.map(v => v.map((x, j) => x + off[j]));
  const nrm = norm(cross(sub(p[1], p[0]), sub(p[2], p[0])));
  if (!nrm.every(Number.isFinite) || Math.hypot(...nrm) < 0.5) continue; // degenerate
  const ids = p.map(vid);
  for (let k = 0; k < 3; k++) {
    const a = ids[k], c = ids[(k + 1) % 3];
    if (a === c) continue;
    const ek = a < c ? `${a}|${c}` : `${c}|${a}`;
    if (!edges.has(ek)) edges.set(ek, { a: Math.min(a, c), c: Math.max(a, c), normals: [] });
    edges.get(ek).normals.push(nrm);
  }
}
const cosLimit = Math.cos((ANGLE * Math.PI) / 180);
const sharp = [];
for (const e of edges.values()) {
  let keep = e.normals.length < 2;
  for (let i = 0; i < e.normals.length && !keep; i++) for (let j = i + 1; j < e.normals.length; j++) {
    const d = e.normals[i][0] * e.normals[j][0] + e.normals[i][1] * e.normals[j][1] + e.normals[i][2] * e.normals[j][2];
    if (d < cosLimit) { keep = true; break; }
  }
  if (keep) sharp.push([vlist[e.a], vlist[e.c]]);
}

// one square tube per edge (8 vertices, 8 triangles), flat normals per side
const pos = [], nor = [], idx = [];
const pmin = [Infinity, Infinity, Infinity], pmax = [-Infinity, -Infinity, -Infinity];
for (const [p0, p1] of sharp) {
  const d = norm(sub(p1, p0));
  const helper = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = norm(cross(d, helper)), v = cross(d, u);
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (let s = 0; s < 4; s++) {
    const c0 = corners[s], c1 = corners[(s + 1) % 4];
    const side = norm(u.map((x, j) => x * (c0[0] + c1[0]) + v[j] * (c0[1] + c1[1])));
    const base = pos.length / 3;
    for (const p of [p0, p1]) for (const c of [c0, c1]) {
      const q = p.map((x, j) => x + (u[j] * c[0] + v[j] * c[1]) * R);
      pos.push(...q); nor.push(...side);
      for (let j = 0; j < 3; j++) { pmin[j] = Math.min(pmin[j], q[j]); pmax[j] = Math.max(pmax[j], q[j]); }
    }
    // quad: p0c0, p0c1, p1c0, p1c1
    idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  }
}
const vcount = pos.length / 3;
const P = new Float32Array(pos), N = new Float32Array(nor), C = new Float32Array(vcount * 4).fill(1), I = new Uint32Array(idx);
const parts = [P, N, C, I].map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength));
const views = []; let at = 0;
for (const p of parts) { views.push({ byteOffset: at, byteLength: p.length }); at += p.length; at = (at + 3) & ~3; }
const bin = Buffer.alloc(at);
parts.forEach((p, i) => p.copy(bin, views[i].byteOffset));
const gltf = {
  asset: { version: '2.0', generator: 'thelastprint stlEdgesToGlb.mjs' },
  scene: 0, scenes: [{ nodes: [0] }],
  nodes: [{ name: 'PerfumeShelfEdges', mesh: 0 }],
  meshes: [{ name: 'PerfumeShelfEdges', primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, indices: 3, material: 0 }] }],
  materials: [{ name: 'HologramEdge', pbrMetallicRoughness: { baseColorFactor: [0.85, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.6 } }],
  buffers: [{ byteLength: bin.length }],
  bufferViews: [
    { buffer: 0, ...views[0], target: 34962 }, { buffer: 0, ...views[1], target: 34962 },
    { buffer: 0, ...views[2], target: 34962 }, { buffer: 0, ...views[3], target: 34963 },
  ],
  accessors: [
    { bufferView: 0, componentType: 5126, count: vcount, type: 'VEC3', min: pmin, max: pmax },
    { bufferView: 1, componentType: 5126, count: vcount, type: 'VEC3' },
    { bufferView: 2, componentType: 5126, count: vcount, type: 'VEC4' },
    { bufferView: 3, componentType: 5125, count: I.length, type: 'SCALAR' },
  ],
};
let json = Buffer.from(JSON.stringify(gltf));
json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + 8 + json.length + 8 + bin.length, 8);
const chunk = (len, type) => { const c = Buffer.alloc(8); c.writeUInt32LE(len, 0); c.writeUInt32LE(type, 4); return c; };
fs.writeFileSync(outPath, Buffer.concat([header, chunk(json.length, 0x4e4f534a), json, chunk(bin.length, 0x004e4942), bin]));
console.log(JSON.stringify({ triangles: n, welded: vlist.length, edges: edges.size, sharpEdges: sharp.length, vertices: vcount }));
