import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sliderToScale, scaleToSlider } from '../../Assets/Scripts/core/handling';

test('slider ends are 50 % and 150 %', () => {
  assert.equal(sliderToScale(0), 0.5);
  assert.equal(sliderToScale(1), 1.5);
});
test('middle is true size', () => assert.equal(sliderToScale(0.5), 1));
test('near 100 % snaps to 100 %', () => {
  assert.equal(sliderToScale(0.52), 1);
  assert.equal(sliderToScale(0.48), 1);
});
test('outside the snap band keeps whole percent', () => {
  assert.equal(sliderToScale(0.54), 1.04);
  assert.equal(sliderToScale(0.123), 0.62);
});
test('values clamp and invert', () => {
  assert.equal(sliderToScale(-1), 0.5);
  assert.equal(scaleToSlider(1), 0.5);
  assert.equal(scaleToSlider(2), 1);
});
