import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PrintSession, START_SCALE } from '../../Assets/Scripts/core/session';
import { HINT_PULL, LINE_INTRO, LINE_STEP, LINE_CAREFUL, LINE_SECOND_EDGE, LINE_FINISHED } from '../../Assets/Scripts/core/assistant';

const P = (x: number) => ({ x, y: 0, z: 0 });

test('starts small at the side with the pull hint', () => {
  const s = new PrintSession();
  assert.equal(s.isPlaced(), false);
  assert.equal(s.displayScale(), START_SCALE);
  assert.equal(s.assistant(), HINT_PULL);
  assert.equal(s.toggleZoom(), false, 'no zoom before it is placed');
});
test('snapping grows it to true size and greets with the next step', () => {
  const s = new PrintSession();
  assert.equal(s.snap(), true);
  assert.equal(s.snap(), false);
  assert.equal(s.displayScale(), 1);
  assert.equal(s.assistant(), LINE_INTRO);
});
test('zoom is 3x and toggles back to true size', () => {
  const s = new PrintSession();
  s.snap();
  assert.equal(s.toggleZoom(), true);
  assert.equal(s.displayScale(), 3);
  s.toggleZoom();
  assert.equal(s.displayScale(), 1);
});
test('the assistant follows the guide: step, careful step, finish', () => {
  const s = new PrintSession();
  s.snap();
  s.guide.done();
  assert.equal(s.assistant(), LINE_STEP);
  for (let k = 0; k < 4; k++) s.guide.done();
  assert.equal(s.guide.stepNumber(), 5);
  assert.equal(s.assistant(), LINE_CAREFUL);
  s.guide.done();
  assert.equal(s.assistant(), LINE_FINISHED);
});
test('fit check on the 29 x 20 mm part: green, amber, red, and a turn makes the 25 mm spot fit', () => {
  const s = new PrintSession();
  s.snap();
  assert.deepEqual(s.sizeMm, { w: 29, h: 20, d: 20 });
  assert.equal(s.label({ a: P(0), b: P(3.5) }).color, 'green');
  assert.equal(s.label({ a: P(0), b: P(2.9) }).color, 'amber');
  const red = s.label({ a: P(0), b: P(2.5) });
  assert.equal(red.color, 'red');
  assert.match(red.verdictText, /too wide · turn it 90°/);
  s.turn90();
  const turned = s.label({ a: P(0), b: P(2.5) });
  assert.equal(turned.color, 'green');
  assert.equal(turned.verdictText, 'Print is 20.0 mm here · fits, 5.0 mm spare');
});
test('zoom never changes the verdict (true size only)', () => {
  const s = new PrintSession();
  s.snap();
  const before = s.label({ a: P(0), b: P(3.5) }).verdictText;
  s.toggleZoom();
  assert.equal(s.label({ a: P(0), b: P(3.5) }).verdictText, before);
});
test('first edge pinched asks for the second', () => {
  const s = new PrintSession();
  s.snap();
  s.setPins(1);
  assert.equal(s.assistant(), LINE_SECOND_EDGE);
  s.addMeasurement(P(0), P(7.5));
  assert.equal(s.assistant(), LINE_INTRO);
  assert.equal(s.measurements().length, 1);
});
test('layers: supports by default, switchable', () => {
  const s = new PrintSession();
  assert.equal(s.getLayer(), 'supports');
  s.setLayer('contacts');
  assert.equal(s.getLayer(), 'contacts');
});
