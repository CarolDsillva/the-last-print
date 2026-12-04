import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SupportSequence } from '../../Assets/Scripts/core/guide';
import { FINISH_TEXT, PRE_STEP_TEXT } from '../../Assets/Scripts/core/trees';

test('starts with the cooling card, then walks six steps to the finish', () => {
  const g = new SupportSequence();
  assert.equal(g.phase(), 'intro');
  assert.equal(g.card().text, PRE_STEP_TEXT);
  assert.equal(g.card().canBack, false);
  const titles: string[] = [];
  while (g.done() === 'step') titles.push(g.card().title);
  assert.deepEqual(titles, ['Step 1 of 6', 'Step 2 of 6', 'Step 3 of 6', 'Step 4 of 6', 'Step 5 of 6', 'Step 6 of 6 · careful']);
  assert.equal(g.phase(), 'finished');
  assert.equal(g.card().text, FINISH_TEXT);
  assert.ok(FINISH_TEXT.startsWith('All supports off.'));
  assert.equal(g.card().canDone, false);
  assert.equal(g.done(), 'finished', 'Done after the finish stays finished');
});
test('progress bar fills one sixth per step', () => {
  const g = new SupportSequence();
  g.done(); assert.equal(g.card().progress, 1 / 6);
  g.done(); g.done(); assert.equal(g.card().progress, 3 / 6);
});
test('removed trees are every earlier step; current trees glow', () => {
  const g = new SupportSequence();
  g.done();
  assert.deepEqual(g.currentTrees(), ['t1', 't2']);
  assert.deepEqual(g.removedTrees(), []);
  g.done();
  assert.deepEqual(g.currentTrees(), ['t3']);
  assert.deepEqual(g.removedTrees(), ['t1', 't2']);
});
test('Back restores the previous step and its trees', () => {
  const g = new SupportSequence();
  g.done(); g.done(); g.done();
  assert.equal(g.stepNumber(), 3);
  g.back();
  assert.equal(g.stepNumber(), 2);
  assert.deepEqual(g.removedTrees(), ['t1', 't2']);
  assert.deepEqual(g.currentTrees(), ['t3']);
  g.back(); g.back();
  assert.equal(g.phase(), 'intro');
  g.back();
  assert.equal(g.phase(), 'intro', 'Back on the intro stays there');
});
test('Back from the finish returns to the careful step', () => {
  const g = new SupportSequence();
  for (let k = 0; k < 7; k++) g.done();
  g.back();
  assert.equal(g.stepNumber(), 6);
  assert.equal(g.card().careful, true);
  assert.equal(g.removedTrees().length, 6);
});
test('Replay only replays a step and does not advance', () => {
  const g = new SupportSequence();
  assert.equal(g.replay(), false);
  g.done();
  assert.equal(g.replay(), true);
  assert.equal(g.replay(), true);
  assert.equal(g.replayCount(), 2);
  assert.equal(g.stepNumber(), 1);
  g.done();
  assert.equal(g.replayCount(), 0);
});
test('only the last step is careful', () => {
  const g = new SupportSequence();
  const flags: boolean[] = [];
  while (g.done() === 'step') flags.push(g.card().careful);
  assert.deepEqual(flags, [false, false, false, false, false, true]);
});
