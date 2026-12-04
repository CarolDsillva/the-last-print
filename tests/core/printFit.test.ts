import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkFit, printExtentAlongMm, quatAxisAngle } from '../../Assets/Scripts/core/printFit';

const ID = { x: 0, y: 0, z: 0, w: 1 };
const SIZE = { w: 55, h: 80, d: 65 };
const O = { x: 0, y: 0, z: 0 };
const X = (cm: number) => ({ x: cm, y: 0, z: 0 });

test('extent along x at identity is the width', () => {
  assert.equal(printExtentAlongMm(SIZE, ID, 1, X(1)), 55);
});
test('extent follows scale', () => {
  assert.equal(printExtentAlongMm(SIZE, ID, 0.5, X(1)), 27.5);
});
test('a 90 degree turn about up swaps width and depth', () => {
  assert.equal(printExtentAlongMm(SIZE, quatAxisAngle({ x: 0, y: 1, z: 0 }, 90), 1, X(1)), 65);
});
test('45 degrees gives the diagonal extent', () => {
  const e = printExtentAlongMm({ w: 10, h: 10, d: 10 }, quatAxisAngle({ x: 0, y: 1, z: 0 }, 45), 1, X(1));
  assert.equal(e, 14.1);
});
test('green: fits with spare', () => {
  const f = checkFit({ w: 58.5, h: 80, d: 70 }, ID, 1, O, X(6.2));
  assert.equal(f.color, 'green');
  assert.equal(f.text, 'Print is 58.5 mm here · fits, 3.5 mm spare');
});
test('amber: under 0.5 mm spare', () => {
  const f = checkFit({ w: 61.7, h: 80, d: 70 }, ID, 1, O, X(6.2));
  assert.equal(f.color, 'amber');
  assert.equal(f.text, 'Tight: 0.3 mm spare');
});
test('red: too wide, suggests quarter turn and scale', () => {
  const f = checkFit({ w: 66.7, h: 80, d: 40 }, ID, 1, O, X(6.27));
  assert.equal(f.color, 'red');
  assert.equal(f.text, '4.0 mm too wide · turn it 90° or scale to 94%');
});
test('red without turn when the turn does not help', () => {
  const f = checkFit({ w: 70, h: 80, d: 70 }, ID, 1, O, X(6));
  assert.equal(f.text, '10.0 mm too wide · scale to 85%');
});
test('rotating the print changes the verdict', () => {
  const size = { w: 50, h: 80, d: 70 };
  assert.equal(checkFit(size, ID, 1, O, X(6)).color, 'green');
  assert.equal(checkFit(size, quatAxisAngle({ x: 0, y: 1, z: 0 }, 90), 1, O, X(6)).color, 'red');
});
test('scaling the print changes the verdict', () => {
  const size = { w: 70, h: 80, d: 70 };
  assert.equal(checkFit(size, ID, 1, O, X(6)).color, 'red');
  assert.equal(checkFit(size, ID, 0.8, O, X(6)).color, 'green');
});
test('degenerate gap asks to measure again', () => {
  assert.equal(checkFit(SIZE, ID, 1, O, X(0.1)).color, 'none');
});
