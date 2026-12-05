import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FitSession, FIT_TAP_TRUE_SIZE, FIT_HINT, FIT_SECOND_EDGE, MAX_ZOOM, MIN_ZOOM } from '../../Assets/Scripts/core/fitSession';
import { SHELF_SIZE_MM, NICHE_TIGHT_MM, NICHE_ROOMY_MM } from '../../Assets/Scripts/core/shelf';
import { checkFit, quatAxisAngle } from '../../Assets/Scripts/core/printFit';

const O = { x: 0, y: 0, z: 0 };
const X = (mm: number) => ({ x: mm / 10, y: 0, z: 0 });

test('shelf size matches the STL (use position: 174.25 wide, 59.5 high, 63.75 deep)', () => {
  assert.deepEqual(SHELF_SIZE_MM, { w: 174.25, h: 59.5, d: 63.75 });
});
test('starts at true size with a green badge and the hint', () => {
  const s = new FitSession(SHELF_SIZE_MM);
  assert.equal(s.isTrueSize(), true);
  assert.deepEqual(s.badge(), { text: 'True size · 100%', color: 'green' });
  assert.equal(s.assistant(), FIT_HINT);
});
test('zoomed: amber badge with the percent, and the assistant asks for True size', () => {
  const s = new FitSession(SHELF_SIZE_MM);
  s.setZoom(2.4);
  assert.deepEqual(s.badge(), { text: 'Zoomed 240% · not true size', color: 'amber' });
  assert.equal(s.assistant(), FIT_TAP_TRUE_SIZE);
});
test('zoom is clamped', () => {
  const s = new FitSession(SHELF_SIZE_MM);
  assert.equal(s.setZoom(10), MAX_ZOOM);
  assert.equal(s.setZoom(0.01), MIN_ZOOM);
});
test('a hair off 1 still counts as true size', () => {
  const s = new FitSession(SHELF_SIZE_MM);
  s.setZoom(1.004);
  assert.equal(s.isTrueSize(), true);
});
test('no verdict while zoomed, only the length', () => {
  const s = new FitSession(SHELF_SIZE_MM);
  s.setZoom(2);
  assert.deepEqual(s.label({ a: O, b: X(NICHE_ROOMY_MM) }), { lengthText: '185.0 mm', verdictText: '', color: 'none' });
});
test('true size: the tight niche is red (no turn suggestion for a wall shelf)', () => {
  const s = new FitSession(SHELF_SIZE_MM);
  const l = s.label({ a: O, b: X(NICHE_TIGHT_MM) });
  assert.equal(l.color, 'red');
  assert.equal(l.verdictText, '4.3 mm too wide · scale to 97%');
});
test('true size: the roomy niche is green', () => {
  const s = new FitSession(SHELF_SIZE_MM);
  const l = s.label({ a: O, b: X(NICHE_ROOMY_MM) });
  assert.equal(l.color, 'green');
  assert.equal(l.verdictText, 'Print is 174.3 mm here · fits, 10.7 mm spare');
});
test('rotation counts: a quarter turn shows the depth across the niche', () => {
  const s = new FitSession(SHELF_SIZE_MM);
  s.setRotation(quatAxisAngle({ x: 0, y: 1, z: 0 }, 90));
  assert.equal(s.label({ a: O, b: X(NICHE_TIGHT_MM) }).color, 'green');
});
test('pins and measurements drive the assistant line', () => {
  const s = new FitSession(SHELF_SIZE_MM);
  s.setPins(1);
  assert.equal(s.assistant(), FIT_SECOND_EDGE);
  s.addMeasurement(O, X(170));
  assert.equal(s.measurements().length, 1);
  s.clearMeasurements();
  assert.equal(s.measurements().length, 0);
});
test('checkFit keeps the turn suggestion by default (the guide)', () => {
  const f = checkFit({ w: 29, h: 20, d: 20 }, { x: 0, y: 0, z: 0, w: 1 }, 1, O, X(25));
  assert.equal(f.text, '4.0 mm too wide · turn it 90° or scale to 86%');
});
