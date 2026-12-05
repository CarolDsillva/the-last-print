import { test } from 'node:test';
import assert from 'node:assert/strict';
import { snapToEdge, levelWith } from '../../Assets/Scripts/core/measure';

const EDGES = [{ x: -3.1, yMin: -6, yMax: 0 }, { x: 3.1, yMin: -6, yMax: 0 }];

test('a point near an edge snaps onto it', () => {
  const r = snapToEdge({ x: -2.5, y: -3, z: 0 }, EDGES, 1.5);
  assert.equal(r.snapped, true);
  assert.deepEqual(r.p, { x: -3.1, y: -3, z: 0 });
});
test('a point far from any edge is kept', () => {
  const r = snapToEdge({ x: 10, y: -3, z: 0 }, EDGES, 1.5);
  assert.equal(r.snapped, false);
  assert.deepEqual(r.p, { x: 10, y: -3, z: 0 });
});
test('snap clamps y into the edge span', () => {
  assert.equal(snapToEdge({ x: 3, y: 1, z: 0 }, EDGES, 1.5).p.y, 0);
});
test('second point is levelled with the first when close', () => {
  assert.deepEqual(levelWith({ x: 0, y: -3, z: 0 }, { x: 6, y: -2.2, z: 0 }, 1.5), { x: 6, y: -3, z: 0 });
  assert.deepEqual(levelWith({ x: 0, y: -3, z: 0 }, { x: 6, y: 2, z: 0 }, 1.5), { x: 6, y: 2, z: 0 });
});
