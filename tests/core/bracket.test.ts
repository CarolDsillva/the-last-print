import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bracketBoxesCm, bracketSizeMm, supportColumnCm, BRACKET_BOXES_MM } from '../../Assets/Scripts/core/bracket';
import { demoPrint, DEMO_SUPPORTS } from '../../Assets/Scripts/core/prints';

test('bracket boxes span the catalog size 60 x 72 x 28 mm', () => {
  assert.deepEqual(bracketSizeMm(), demoPrint().sizeMm);
});
test('lens boxes: y up = STL z, z out = STL y, cm', () => {
  const lip = bracketBoxesCm()[1];
  assert.deepEqual(lip.min, [-3, 5.2, 0.4]);
  assert.deepEqual(lip.max, [3, 5.6, 2.8]);
});
test('hook boxes are the fragile part', () => {
  assert.deepEqual(bracketBoxesCm().filter(b => b.part === 'hook').length, 2);
});
test('exported STL matches the shared box layout', () => {
  const stl = readFileSync(new URL('../../exports/demo_wall_bracket.stl', import.meta.url), 'utf8');
  const v = [...stl.matchAll(/vertex (\S+) (\S+) (\S+)/g)].map(m => [+m[1], +m[2], +m[3]]);
  assert.equal(v.length, BRACKET_BOXES_MM.length * 12 * 3);
  const ax = (i: number) => [Math.min(...v.map(p => p[i])), Math.max(...v.map(p => p[i]))];
  assert.deepEqual(ax(0), [-30, 30]);
  assert.deepEqual(ax(1), [0, 28]);
  assert.deepEqual(ax(2), [0, 72]);
  // every box corner in the layout appears as an STL vertex
  for (const { box: b } of BRACKET_BOXES_MM) {
    for (const x of [b.x0, b.x1]) for (const y of [b.yOut0, b.yOut1]) for (const z of [b.z0, b.z1]) {
      assert.ok(v.some(p => p[0] === x && p[1] === y && p[2] === z), `corner ${x},${y},${z}`);
    }
  }
});
test('lip supports reach the underside of the lip (5.2 cm)', () => {
  for (const id of ['s1', 's2', 's3']) {
    const s = DEMO_SUPPORTS.find(d => d.id === id)!;
    assert.equal(supportColumnCm(s.pos, 0.5).max[1], 5.2);
  }
});
test('support columns stand on the build plate', () => {
  for (const s of DEMO_SUPPORTS) assert.equal(supportColumnCm(s.pos, 0.4).min[1], 0);
});

const overlaps = (a: { min: number[]; max: number[] }, b: { min: number[]; max: number[] }) =>
  [0, 1, 2].every(i => a.min[i] < b.max[i] - 1e-9 && b.min[i] < a.max[i] - 1e-9);

test('supports marked as not touching the hook stay clear of the hook', () => {
  const hook = bracketBoxesCm().filter(b => b.part === 'hook');
  for (const s of DEMO_SUPPORTS.filter(d => !d.touchesFragile)) {
    const col = supportColumnCm(s.pos, 0.5);
    for (const h of hook) assert.ok(!overlaps(col, h), `${s.id} runs through the hook`);
  }
});
test('the gusset support stands under the lip gusset (4.6 cm), inside its footprint', () => {
  const s4 = DEMO_SUPPORTS.find(d => d.id === 's4')!;
  const col = supportColumnCm(s4.pos, 0.5);
  const gusset = bracketBoxesCm()[2];
  assert.equal(col.max[1], gusset.min[1]);
  assert.ok(col.min[0] >= gusset.min[0] && col.max[0] <= gusset.max[0]);
  assert.ok(col.min[2] >= gusset.min[2] && col.max[2] <= gusset.max[2]);
  assert.match(s4.howTo, /gusset/);
});
