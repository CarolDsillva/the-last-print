import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Loop, type KV } from '../../Assets/Scripts/core/loop';
import {
  stripModel, hookStateFor, parseVoiceCommand, transitionLog, isFreshState, TAG_LABELS,
} from '../../Assets/Scripts/LastPrintStageRules';

const memStore = (): KV => {
  const m = new Map<string, string>();
  return { get: k => m.get(k) ?? null, set: (k, v) => void m.set(k, v) };
};
const none = { verdictKind: null, supportsDone: false, tagChosen: false } as const;

test('fresh preview: Print it disabled until measured, no reset', () => {
  const m = stripModel(new Loop(memStore()).state(), none);
  assert.equal(m.litStage, 'preview');
  assert.equal(m.primary, 'printIt');
  assert.equal(m.primaryEnabled, false);
  assert.equal(m.secondary, null);
  assert.equal(m.backVisible, false);
});
test('criterion 1: v0 tight offers Adjust to fit; v1 fits offers Print it', () => {
  const l = new Loop(memStore());
  const tight = stripModel(l.state(), { ...none, verdictKind: 'tight' });
  assert.equal(tight.primary, 'adjustToFit');
  assert.equal(tight.primaryEnabled, true);
  const fits = stripModel(l.adjustToFit(), { ...none, verdictKind: 'fits' });
  assert.equal(fits.primary, 'printIt');
  assert.equal(fits.primaryEnabled, true);
  assert.equal(fits.secondary, 'resetLoop');
});
test('remeasure keeps Print it disabled', () => {
  const m = stripModel(new Loop(memStore()).state(), { ...none, verdictKind: 'remeasure' });
  assert.equal(m.primaryEnabled, false);
});
test('criterion 2: first layer shows Continue', () => {
  const l = new Loop(memStore());
  const m = stripModel(l.advance(), none);
  assert.equal(m.litStage, 'firstLayer');
  assert.equal(m.primary, 'continue');
  assert.equal(m.primaryEnabled, true);
});
test('criterion 3: supports Done only when done, Back visible', () => {
  const l = new Loop(memStore());
  l.advance();
  const s = l.advance();
  assert.equal(stripModel(s, none).primaryEnabled, false);
  assert.equal(stripModel(s, none).backVisible, true);
  assert.equal(stripModel(s, { ...none, supportsDone: true }).primaryEnabled, true);
  assert.equal(stripModel(s, none).primary, 'done');
});
test('criterion 4: Make v2 enabled only after a tag, reset always offered', () => {
  const l = new Loop(memStore());
  l.advance(); l.advance();
  const s = l.advance();
  assert.equal(s.stage, 'fitTest');
  assert.equal(stripModel(s, none).primary, 'makeV2');
  assert.equal(stripModel(s, none).primaryEnabled, false);
  assert.equal(stripModel(s, { ...none, tagChosen: true }).primaryEnabled, true);
  assert.equal(stripModel(s, none).secondary, 'resetLoop');
  assert.equal(TAG_LABELS.tooTight, 'too tight');
});
test('criterion 5: reset returns to a fresh state with no reset action', () => {
  const l = new Loop(memStore());
  l.adjustToFit(); l.advance(); l.advance(); l.advance();
  l.tag('hook-opening', 'tooTight');
  const s = l.reset();
  assert.equal(isFreshState(s), true);
  assert.equal(stripModel(s, none).secondary, null);
  assert.equal(transitionLog(s), '[LastPrint] stage=preview version=v0 offset=0');
});
test('hook tint follows the verdict', () => {
  assert.equal(hookStateFor('tight'), 'tight');
  assert.equal(hookStateFor('fits'), 'fits');
  assert.equal(hookStateFor('remeasure'), 'neutral');
  assert.equal(hookStateFor(null), 'neutral');
});
test('voice keywords', () => {
  assert.equal(parseVoiceCommand('Next'), 'next');
  assert.equal(parseVoiceCommand('go back'), 'back');
  assert.equal(parseVoiceCommand('it is too tight.'), 'tooTight');
  assert.equal(parseVoiceCommand('Too loose'), 'tooLoose');
  assert.equal(parseVoiceCommand('misaligned'), 'misaligned');
  assert.equal(parseVoiceCommand('hello there'), null);
  assert.equal(parseVoiceCommand(''), null);
});
test('transition log after make v2 carries the learned offset', () => {
  const l = new Loop(memStore());
  l.adjustToFit(); l.advance(); l.advance(); l.advance();
  l.tag('hook-opening', 'tooTight');
  assert.equal(transitionLog(l.makeNext()), '[LastPrint] stage=preview version=v2 offset=0.3');
});
