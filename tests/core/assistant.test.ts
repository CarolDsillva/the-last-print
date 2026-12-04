import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assistantLine, type AssistantState } from '../../Assets/Scripts/core/assistant';

const base: AssistantState = {
  printOut: false, isDemo: true, pinsPlaced: 0, measurements: 0,
  supportsMode: false, step: 1, totalSteps: 6, stepHowTo: 'cut it', fragileLabel: 'hook',
};

test('nothing out: pinch the shelf', () => assert.equal(assistantLine(base), 'Pinch a print from the shelf'));
test('print out: check a spot', () =>
  assert.equal(assistantLine({ ...base, printOut: true }), 'Place the print, then pinch two points to check a spot'));
test('one pin: pinch the second point', () =>
  assert.equal(assistantLine({ ...base, printOut: true, pinsPlaced: 1 }), 'Pinch the second point'));
test('after measuring the demo: remove supports hint', () =>
  assert.match(assistantLine({ ...base, printOut: true, measurements: 1 }), /Remove supports/));
test('supports mode: step line', () =>
  assert.equal(assistantLine({ ...base, printOut: true, supportsMode: true, step: 3 }), 'Step 3 of 6: cut it'));
test('supports done: finish message', () =>
  assert.equal(assistantLine({ ...base, printOut: true, supportsMode: true, step: 0 }),
    'All supports off · hook intact. Sand the marks at the base.'));
