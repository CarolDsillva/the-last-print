import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getTwin, nextVersion } from '../../Assets/Scripts/core/twin';

test('hook opening per version', () => {
  assert.equal(getTwin('v0').interfaces[0].nominalMm, 18);
  assert.equal(getTwin('v1').interfaces[0].nominalMm, 20);
  assert.equal(getTwin('v2').interfaces[0].nominalMm, 20.3);
  assert.equal(getTwin('v0').interfaces[0].id, 'hook-opening');
});

test('support orders are exactly 1..6', () => {
  const orders = getTwin('v1').supports.map(s => s.order).sort((a, b) => a - b);
  assert.deepEqual(orders, [1, 2, 3, 4, 5, 6]);
});

test('supports near fragile parts are removed last', () => {
  const s = getTwin('v1').supports;
  const minFragile = Math.min(...s.filter(x => x.nearFragile).map(x => x.order));
  const maxOther = Math.max(...s.filter(x => !x.nearFragile).map(x => x.order));
  assert.ok(minFragile > maxOther);
});

test('first layer flag and fragile hook', () => {
  const t = getTwin('v1');
  assert.equal(t.firstLayer.issue, 'Corner lifting');
  assert.equal(t.firstLayer.fix, 'Raise bed temp +5 °C, then continue');
  assert.equal(t.fragile[0].id, 'hook');
});

test('version chain ends at v2', () => {
  assert.equal(nextVersion('v0'), 'v1');
  assert.equal(nextVersion('v1'), 'v2');
  assert.equal(nextVersion('v2'), null);
});
