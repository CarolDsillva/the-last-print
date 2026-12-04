import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fanMarkers } from '../../Assets/Scripts/core/markers';
import { DEMO_SUPPORTS } from '../../Assets/Scripts/core/prints';

test('six markers for the demo supports never overlap (3 cm discs)', () => {
  const pts = DEMO_SUPPORTS.map(s => ({ x: s.pos.x, y: s.pos.y }));
  const out = fanMarkers(pts, { x: 0, y: 3.6 }, 9, 4);
  assert.equal(out.length, 6);
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
    const d = Math.hypot(out[i].x - out[j].x, out[i].y - out[j].y);
    assert.ok(d >= 3.9, `markers ${i},${j} ${d.toFixed(2)} cm apart`);
  }
});
test('markers sit on the circle', () => {
  const out = fanMarkers([{ x: 1, y: 0 }], { x: 0, y: 0 }, 9, 4);
  assert.ok(Math.abs(Math.hypot(out[0].x, out[0].y) - 9) < 1e-9);
  assert.ok(Math.abs(out[0].y) < 1e-9);
});
test('empty input', () => assert.deepEqual(fanMarkers([], { x: 0, y: 0 }, 9, 4), []));
