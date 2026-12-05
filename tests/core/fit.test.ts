import { test } from 'node:test';
import assert from 'node:assert/strict';
import { measureGapMm } from '../../Assets/Scripts/core/fit';

test('two points 2 cm apart are 20 mm', () => {
  assert.equal(measureGapMm({ x: 0, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }), 20);
});
test('the stand-in shelf gap reads 62.0 mm', () => {
  assert.equal(measureGapMm({ x: -3.1, y: -5, z: -80 }, { x: 3.1, y: -5, z: -80 }), 62);
});
test('3-4-5 diagonal in cm is 50 mm', () => {
  assert.equal(measureGapMm({ x: 0, y: 0, z: 0 }, { x: 3, y: 4, z: 0 }), 50);
});
