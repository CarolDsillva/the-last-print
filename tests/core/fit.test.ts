import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitVerdict, measureGapMm } from '../../Assets/Scripts/core/fit';

test('v0 is 2 mm too tight', () => {
  assert.deepEqual(fitVerdict(18, 20), {
    kind: 'tight', diffMm: -2, text: 'Opening 18.0 mm · edge 20.0 mm · 2.0 mm too tight',
  });
});
test('exact match fits (snug)', () => assert.equal(fitVerdict(20, 20).kind, 'fits'));
test('more than 1 mm clearance is loose', () => assert.equal(fitVerdict(22, 20).kind, 'loose'));
test('gap under 2 mm asks to measure again', () => assert.equal(fitVerdict(20, 1.5).kind, 'remeasure'));
test('gap over 200 mm asks to measure again', () => assert.equal(fitVerdict(20, 250).kind, 'remeasure'));
test('learned offset makes v1 tight', () => assert.equal(fitVerdict(20, 20, 0.3).kind, 'tight'));
test('learned offset makes v2 fit', () => assert.equal(fitVerdict(20.3, 20, 0.3).kind, 'fits'));
test('two points 2 cm apart are 20 mm', () => {
  assert.equal(measureGapMm({ x: 0, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }), 20);
});
