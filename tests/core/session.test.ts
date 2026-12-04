import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PrintSession } from '../../Assets/Scripts/core/session';

const A = { x: 6.9, y: -8, z: -78.4 };
const B = { x: 13.1, y: -8, z: -78.4 }; // 62.0 mm apart

test('starts with the shelf prompt', () => {
  assert.equal(new PrintSession().assistant(), 'Pinch a print from the shelf');
});
test('picking a print brings it out at 100 % with W × H × D', () => {
  const s = new PrintSession();
  s.pick('bracket');
  assert.equal(s.scaleText(), '100%');
  assert.equal(s.sizeText(), '60 × 72 × 28 mm');
  assert.match(s.assistant(), /pinch two points to check a spot/);
});
test('bracket in the 62 mm gap: green, then amber at 103 %, red at 104 %', () => {
  const s = new PrintSession();
  s.pick('bracket');
  s.addMeasurement(A, B);
  const m = s.measurements()[0];
  assert.deepEqual(s.label(m), { lengthText: '62.0 mm', verdictText: 'Print is 60.0 mm here · fits, 2.0 mm spare', color: 'green' });
  s.setScale(1.03);
  assert.deepEqual(s.label(m), { lengthText: '62.0 mm', verdictText: 'Tight: 0.2 mm spare', color: 'amber' });
  s.setScale(1.04);
  assert.equal(s.label(m).color, 'red');
  assert.equal(s.label(m).verdictText, '0.4 mm too wide · turn it 90° or scale to 103%');
});
test('turning the print 90° changes the verdict (depth 28 mm along the line)', () => {
  const s = new PrintSession();
  s.pick('stand');
  s.addMeasurement(A, B);
  const m = s.measurements()[0];
  assert.equal(s.label(m).color, 'red');
  assert.equal(s.label(m).verdictText, '8.0 mm too wide · scale to 88%');
  s.pick('bracket');
  s.turn90();
  assert.equal(s.label(m).verdictText, 'Print is 28.0 mm here · fits, 34.0 mm spare');
  s.turn90();
  assert.equal(s.label(m).verdictText, 'Print is 60.0 mm here · fits, 2.0 mm spare');
});
test('a measurement without a print shows its length only', () => {
  const s = new PrintSession();
  s.addMeasurement(A, B);
  assert.deepEqual(s.label(s.measurements()[0]), { lengthText: '62.0 mm', verdictText: 'Bring out a print to check it', color: 'none' });
});
test('pins and measurements drive the assistant line; clear resets', () => {
  const s = new PrintSession();
  s.pick('vase');
  s.setPins(1);
  assert.equal(s.assistant(), 'Pinch the second point');
  s.addMeasurement(A, B);
  assert.equal(s.assistant(), 'Pinch two more points to check another spot');
  s.clearMeasurements();
  assert.equal(s.measurements().length, 0);
});
test('pinned measurements are capped', () => {
  const s = new PrintSession();
  for (let i = 0; i < 9; i++) s.addMeasurement(A, B, 6);
  assert.equal(s.measurements().length, 6);
});
test('remove supports walks s1..s6, back restores, ends with the finish message', () => {
  const s = new PrintSession();
  s.pick('bracket');
  s.setScale(1.2);
  assert.equal(s.canRemoveSupports(), true);
  assert.equal(s.startSupports()?.id, 's1');
  assert.equal(s.getScale(), 1);
  assert.match(s.assistant(), /^Step 1 of 6: /);
  const seen = ['s1'];
  for (let i = 0; i < 5; i++) seen.push(s.removeCurrent()!.id);
  assert.deepEqual(seen, ['s1', 's2', 's3', 's4', 's5', 's6']);
  assert.equal(s.back()?.id, 's5');
  assert.equal(s.step(), 5);
  s.removeCurrent();
  s.removeCurrent();
  assert.equal(s.supportsDone(), true);
  assert.equal(s.assistant(), 'All supports off · hook intact. Sand the marks at the base.');
  assert.equal(s.back()?.id, 's6');
  s.endSupports();
  assert.equal(s.isSupportsMode(), false);
});
test('only the demo print has Remove supports', () => {
  const s = new PrintSession();
  s.pick('vase');
  assert.equal(s.canRemoveSupports(), false);
  assert.equal(s.startSupports(), null);
});

test('support mode puts the print upright, so pinned verdicts read the upright width', () => {
  const s = new PrintSession();
  s.pick('bracket');
  s.addMeasurement(A, B, 6);
  s.turn90();
  assert.match(s.label(s.measurements()[0]).verdictText, /^Print is 28\.0 mm here/);
  s.startSupports();
  assert.deepEqual(s.getRotation(), { x: 0, y: 0, z: 0, w: 1 });
  assert.equal(s.label(s.measurements()[0]).verdictText, 'Print is 60.0 mm here · fits, 2.0 mm spare');
});
