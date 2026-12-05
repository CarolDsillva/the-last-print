// stlToGlb.mjs - convert a binary STL (mm, Z up) to a flat-shaded GLB for Lens Studio.
// No dependencies. Usage: node tools/stlToGlb.mjs <in.stl> <out.glb> [--axes=use]
//
// Axes (default "use"): the perfume shelf is printed in its use position (floor plate on the bed,
// back panel rising at the low-X side, front lip at the high-X side), so the print Z is up.
// Lens Studio is Y up, right handed, the user looks along -Z:
//   lens X = STL Y (the 174 mm length runs along the wall)
//   lens Y = STL Z (up; the floor's underside sits at y = 0)
//   lens Z = STL X (the back panel at -Z, toward the wall; the front lip at +Z, toward the user)
// A cyclic swap keeps handedness, so triangle winding is unchanged.
// Units stay millimetres; the Lens applies 0.1 (mm -> cm) for true size.
// The pivot is centred on X and Z with the base at y = 0. Prints the result bounds as JSON.
import fs from 'fs';

const [, , inPath, outPath] = process.argv;
if (!inPath || !outPath) { console.error('usage: node tools/stlToGlb.mjs <in.stl> <out.glb>'); process.exit(1); }
const b = fs.readFileSync(inPath);
const n = b.readUInt32LE(80);
if (84 + n * 50 !== b.length) { console.error(`not a binary STL (${n} tris, ${b.length} bytes)`); process.exit(1); }

const map = (x, y, z) => [y, z, x];
const raw = new Float32Array(n * 9);
const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < n; i++) {
  const o = 84 + i * 50;
  for (let k = 0; k < 3; k++) {
    const p = map(b.readFloatLE(o + 12 + k * 12), b.readFloatLE(o + 16 + k * 12), b.readFloatLE(o + 20 + k * 12));
    for (let j = 0; j < 3; j++) { raw[i * 9 + k * 3 + j] = p[j]; mn[j] = Math.min(mn[j], p[j]); mx[j] = Math.max(mx[j], p[j]); }
  }
}
const off = [-(mn[0] + mx[0]) / 2, -mn[1], -(mn[2] + mx[2]) / 2];

const vcount = n * 3;
const pos = new Float32Array(vcount * 3), nor = new Float32Array(vcount * 3), col = new Float32Array(vcount * 4).fill(1);
const pmin = [Infinity, Infinity, Infinity], pmax = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < n; i++) {
  const v = [0, 1, 2].map(k => [0, 1, 2].map(j => raw[i * 9 + k * 3 + j] + off[j]));
  const e1 = v[1].map((x, j) => x - v[0][j]), e2 = v[2].map((x, j) => x - v[0][j]);
  const c = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  const L = Math.hypot(c[0], c[1], c[2]) || 1;
  for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) {
    const idx = (i * 3 + k) * 3 + j;
    pos[idx] = v[k][j]; nor[idx] = c[j] / L;
    pmin[j] = Math.min(pmin[j], v[k][j]); pmax[j] = Math.max(pmax[j], v[k][j]);
  }
}
const idx = new Uint16Array(vcount);
if (vcount > 65535) { console.error('too many vertices for 16-bit indices'); process.exit(1); }
for (let i = 0; i < vcount; i++) idx[i] = i;

// one buffer: positions, normals, colours, indices (each 4-byte aligned)
const parts = [pos, nor, col, idx].map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength));
const views = []; let at = 0;
for (const p of parts) { views.push({ byteOffset: at, byteLength: p.length }); at += p.length; at = (at + 3) & ~3; }
const bin = Buffer.alloc(at);
parts.forEach((p, i) => p.copy(bin, views[i].byteOffset));

const gltf = {
  asset: { version: '2.0', generator: 'thelastprint stlToGlb.mjs' },
  scene: 0, scenes: [{ nodes: [0] }],
  nodes: [{ name: 'PerfumeShelf', mesh: 0 }],
  meshes: [{ name: 'PerfumeShelf', primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, indices: 3, material: 0 }] }],
  materials: [{ name: 'Hologram', pbrMetallicRoughness: { baseColorFactor: [0.7, 0.93, 1, 1], metallicFactor: 0, roughnessFactor: 0.6 } }],
  buffers: [{ byteLength: bin.length }],
  bufferViews: [
    { buffer: 0, ...views[0], target: 34962 }, { buffer: 0, ...views[1], target: 34962 },
    { buffer: 0, ...views[2], target: 34962 }, { buffer: 0, ...views[3], target: 34963 },
  ],
  accessors: [
    { bufferView: 0, componentType: 5126, count: vcount, type: 'VEC3', min: pmin, max: pmax },
    { bufferView: 1, componentType: 5126, count: vcount, type: 'VEC3' },
    { bufferView: 2, componentType: 5126, count: vcount, type: 'VEC4' },
    { bufferView: 3, componentType: 5123, count: vcount, type: 'SCALAR' },
  ],
};
let json = Buffer.from(JSON.stringify(gltf));
json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + 8 + json.length + 8 + bin.length, 8);
const chunk = (len, type) => { const c = Buffer.alloc(8); c.writeUInt32LE(len, 0); c.writeUInt32LE(type, 4); return c; };
fs.writeFileSync(outPath, Buffer.concat([header, chunk(json.length, 0x4e4f534a), json, chunk(bin.length, 0x004e4942), bin]));
const r2 = x => Math.round(x * 100) / 100;
console.log(JSON.stringify({ triangles: n, boundsMm: { min: pmin.map(r2), max: pmax.map(r2) },
  sizeMm: { w: r2(pmax[0] - pmin[0]), h: r2(pmax[1] - pmin[1]), d: r2(pmax[2] - pmin[2]) } }));
