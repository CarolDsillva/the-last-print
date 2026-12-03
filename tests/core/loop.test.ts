import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Loop, type KV } from '../../Assets/Scripts/core/loop';

const memStore = (): KV => {
  const m = new Map<string, string>();
  return { get: k => m.get(k) ?? null, set: (k, v) => void m.set(k, v) };
};
const toFitTest = (l: Loop) => { l.adjustToFit(); l.advance(); l.advance(); l.advance(); };

test('fresh loop starts at v0 preview with no offset', () => {
  const s = new Loop(memStore()).state();
  assert.deepEqual(s, { version: 'v0', stage: 'preview', learnedOffsetMm: 0, tags: [] });
});
test('adjustToFit moves v0 to v1', () => {
  const l = new Loop(memStore());
  assert.equal(l.adjustToFit().version, 'v1');
});
test('three advances reach fit test, and it stays there', () => {
  const l = new Loop(memStore());
  toFitTest(l);
  assert.equal(l.state().stage, 'fitTest');
  assert.equal(l.advance().stage, 'fitTest');
});
test('too tight on the opening learns +0.3 mm', () => {
  const l = new Loop(memStore());
  toFitTest(l);
  const r = l.tag('hook-opening', 'tooTight');
  assert.equal(r.state.learnedOffsetMm, 0.3);
  assert.equal(r.suggestion, 'Hook opening +0.3 mm (learned for this printer)');
  assert.deepEqual(r.state.tags, [{ interfaceId: 'hook-opening', tag: 'tooTight', version: 'v1' }]);
});
test('too loose learns -0.3 mm, misaligned changes nothing', () => {
  const l = new Loop(memStore());
  assert.equal(l.tag('hook-opening', 'tooLoose').state.learnedOffsetMm, -0.3);
  const m = l.tag('hook-opening', 'misaligned');
  assert.equal(m.state.learnedOffsetMm, -0.3);
  assert.equal(m.suggestion, 'Check alignment: no size change');
});
test('makeNext returns to preview with v2, and stays v2 after', () => {
  const l = new Loop(memStore());
  toFitTest(l);
  l.tag('hook-opening', 'tooTight');
  assert.deepEqual([l.makeNext().version, l.state().stage], ['v2', 'preview']);
  assert.equal(l.makeNext().version, 'v2');
});
test('state survives a new session on the same store', () => {
  const store = memStore();
  const l = new Loop(store);
  toFitTest(l);
  l.tag('hook-opening', 'tooTight');
  l.makeNext();
  const again = new Loop(store).state();
  assert.equal(again.version, 'v2');
  assert.equal(again.learnedOffsetMm, 0.3);
});
test('reset clears and saves', () => {
  const store = memStore();
  const l = new Loop(store);
  toFitTest(l);
  l.tag('hook-opening', 'tooTight');
  l.reset();
  assert.deepEqual(new Loop(store).state(), { version: 'v0', stage: 'preview', learnedOffsetMm: 0, tags: [] });
});
test('corrupt saved state starts fresh', () => {
  const store = memStore();
  store.set('tlp.state', '{not json');
  assert.equal(new Loop(store).state().version, 'v0');
});
