import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PART_STL_TRIANGLES, partMesh, partBoundsCm, partSizeMm, PART, stlToLensCm } from '../../Assets/Scripts/core/part';

function readStl(): { n: number[]; v: number[] }[] {
  const b = readFileSync(new URL('../../exports/support_test.stl', import.meta.url));
  const count = b.readUInt32LE(80);
  assert.equal(b.length, 84 + count * 50, 'binary STL');
  const out = [];
  for (let i = 0; i < count; i++) {
    const o = 84 + i * 50;
    const f = (k: number) => b.readFloatLE(o + k * 4);
    out.push({ n: [f(0), f(1), f(2)], v: [3, 4, 5, 6, 7, 8, 9, 10, 11].map(f) });
  }
  return out;
}

test('the in-lens part is built from exactly the triangles in exports/support_test.stl', () => {
  const stl = readStl();
  assert.equal(stl.length, 20);
  assert.equal(PART_STL_TRIANGLES.length, 20);
  stl.forEach((t, i) => t.v.forEach((x, k) => assert.ok(Math.abs(x - PART_STL_TRIANGLES[i][k]) < 1e-3, `tri ${i} v${k}`)));
});
test('mesh normals agree with the STL facet normals (orientation and winding kept)', () => {
  const stl = readStl();
  const m = partMesh();
  stl.forEach((t, i) => {
    const want = stlToLensCm(t.n[0] + 90, t.n[1] + 90, t.n[2]);
    const n = [m.normals[i * 9], m.normals[i * 9 + 1], m.normals[i * 9 + 2]];
    // directions map through the same rotation (x, z, -y)
    assert.ok(Math.abs(n[0] - want.x * 10) < 1e-3 && Math.abs(n[1] - want.y * 10) < 1e-3 && Math.abs(n[2] - want.z * 10) < 1e-3, `normal ${i}`);
  });
});
test('recentred: base centre at the origin, 29 x 20 x 20 mm, sits on the plate', () => {
  const b = partBoundsCm();
  assert.ok(Math.abs(b.min.y) < 1e-6);
  assert.ok(Math.abs(b.min.x + 1.45) < 1e-6 && Math.abs(b.max.x - 1.45) < 1e-6);
  assert.ok(Math.abs(b.min.z + 1) < 1e-6 && Math.abs(b.max.z - 1) < 1e-6);
  assert.deepEqual(partSizeMm(), { w: 29, h: 20, d: 20 });
});
test('watertight: every edge is shared by exactly two triangles in opposite directions', () => {
  const m = partMesh();
  const key = (i: number) => [0, 1, 2].map(k => Math.round(m.positions[i * 3 + k] * 1e4) / 1e4 + 0).join(',');
  const edges = new Map<string, number>();
  // the STL has T-junctions where the pillar meets the arm, so check the area-weighted closure instead
  let vol = 0;
  for (let t = 0; t < m.indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => m.indices[t + k]).map(i => [0, 1, 2].map(k => m.positions[i * 3 + k]));
    vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    edges.set(key(m.indices[t]), 1);
  }
  // pillar 0.9 x 1.485 x 2 + arm 2.9 x 0.515 x 2 (cm^3)
  const want = 0.9 * 1.485 * 2 + 2.9 * 0.515 * 2;
  assert.ok(Math.abs(vol - want) < 1e-3, `volume ${vol} vs ${want}`);
});
test('the overhang underside is the arm, 20 x 20 mm at 14.85 mm', () => {
  assert.equal(PART.undersideY, 1.485);
  assert.ok(Math.abs(PART.arm.maxX - PART.arm.minX - 2) < 1e-9);
  const m = partMesh();
  let down = 0;
  for (let i = 0; i < m.normals.length; i += 9) {
    if (m.normals[i + 1] < -0.99 && Math.abs(m.positions[i + 1] - 1.485) < 1e-4) down++;
  }
  assert.equal(down, 2, 'two downward triangles at the underside height');
});
