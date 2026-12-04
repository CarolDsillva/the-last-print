import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assistantLine, HINT_PULL } from '../../Assets/Scripts/core/assistant';

test('before the pull the hint is the exact brief text', () => {
  assert.equal(assistantLine({ placed: false, pinsPlaced: 0, guide: 'intro', careful: false }), HINT_PULL);
  assert.equal(HINT_PULL, 'Grab the print and pull it to the centre.');
});
test('the second-edge prompt wins over the guide line', () => {
  assert.equal(assistantLine({ placed: true, pinsPlaced: 1, guide: 'step', careful: true }), 'Pinch the second edge of the gap.');
});
