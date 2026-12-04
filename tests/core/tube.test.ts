import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tubeMesh, tubeLengthCm, tubeSizeMm, centreAt, undersideAt, lowCapAt, tangentAt, TUBE } from '../../Assets/Scripts/core/tube';
// @ts-ignore - plain ESM tool
import { tubeStl } from '../../tools/genTubeStl.mjs';

const dist = (a: any, b: any) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

test('the tube is about 9 cm long and 1.4 cm thick', () => {
  assert.ok(Math.abs(tubeLengthCm() - 9) < 0.5, `length ${tubeLengthCm()}`);
  assert.equal(TUBE.radiusCm * 2, 1.4);
  assert.equal(tubeSizeMm().d, 14);
});
test('it starts low on one side and ends higher on the other', () => {
  const low = centreAt(TUBE.startDeg);
  const high = centreAt(TUBE.endDeg);
  assert.ok(low.x < high.x && low.y < high.y);
  assert.ok(low.y - TUBE.radiusCm > 0, 'clear of the plate (room for short supports)');
  assert.ok(centreAt(90).y > high.y, 'curves up and over');
});
test('underside points lie on the tube surface and face down', () => {
  for (const deg of [22, 54, 90, 132, 158, 178]) {
    const p = undersideAt(deg);
    assert.ok(Math.abs(dist(p, centreAt(deg)) - TUBE.radiusCm) < 1e-9);
    assert.ok(p.y < centreAt(deg).y, `${deg} below the centreline`);
  }
});
test('the low-end cap faces the plate', () => {
  const t = tangentAt(TUBE.startDeg);
  assert.ok(-t.y < -0.9, 'cap normal (-tangent) points down');
  assert.ok(lowCapAt(0, 0.6).y < centreAt(TUBE.startDeg - 10).y);
});

function edgeCounts(m: { positions: number[]; indices: number[] }) {
  const key = (i: number) => [0, 1, 2].map(k => (Math.round(m.positions[i * 3 + k] * 1e5) / 1e5 + 0).toFixed(5)).join(',');
  const edges = new Map<string, number>();
  for (let t = 0; t < m.indices.length; t += 3) {
    const v = [m.indices[t], m.indices[t + 1], m.indices[t + 2]].map(key);
    for (let e = 0; e < 3; e++) {
      const a = v[e], b = v[(e + 1) % 3];
      const k = `${a}>${b}`;
      edges.set(k, (edges.get(k) ?? 0) + 1);
    }
  }
  return edges;
}
test('the mesh is watertight and consistently wound (every edge used once each way)', () => {
  const edges = edgeCounts(tubeMesh(24, 12));
  for (const [k, n] of edges) {
    const [a, b] = k.split('>');
    assert.equal(n, 1, `edge ${k} used ${n}x`);
    assert.equal(edges.get(`${b}>${a}`), 1, `edge ${k} has no twin`);
  }
});
test('triangles face outward (signed volume is positive)', () => {
  const m = tubeMesh(48, 64);
  let vol = 0;
  const P = (i: number) => [m.positions[i * 3], m.positions[i * 3 + 1], m.positions[i * 3 + 2]];
  for (let t = 0; t < m.indices.length; t += 3) {
    const [a, b, c] = [P(m.indices[t]), P(m.indices[t + 1]), P(m.indices[t + 2])];
    vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  const expected = Math.PI * TUBE.radiusCm ** 2 * tubeLengthCm();
  assert.ok(Math.abs(vol - expected) / expected < 0.02, `volume ${vol} vs ${expected}`);
});
test('the exported STL is the same shape as the in-lens mesh', () => {
  const file = readFileSync(new URL('../../exports/curved_tube.stl', import.meta.url), 'utf8');
  assert.equal(file, tubeStl());
  const zs = [...file.matchAll(/vertex \S+ \S+ (\S+)/g)].map(m => +m[1]);
  const b = tubeSizeMm();
  assert.ok(Math.abs(Math.max(...zs) - Math.min(...zs) - b.h) < 0.6);
});
