import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SupportSequence } from '../../Assets/Scripts/core/supports';
import { getTwin } from '../../Assets/Scripts/core/twin';

const shuffled = () => [...getTwin('v1').supports].reverse();

test('starts at order 1 even when input is shuffled', () => {
  assert.equal(new SupportSequence(shuffled()).current()?.id, 's1');
});
test('six next() calls finish the sequence', () => {
  const q = new SupportSequence(shuffled());
  for (let i = 0; i < 6; i++) q.next();
  assert.ok(q.isDone());
  assert.equal(q.current(), null);
  assert.deepEqual(q.removed(), ['s1', 's2', 's3', 's4', 's5', 's6']);
});
test('next() after done stays done, no wraparound', () => {
  const q = new SupportSequence(shuffled());
  for (let i = 0; i < 6; i++) q.next();
  assert.equal(q.next(), null);
  assert.equal(q.removed().length, 6);
});
test('back() from done restores s6', () => {
  const q = new SupportSequence(shuffled());
  for (let i = 0; i < 6; i++) q.next();
  assert.equal(q.back()?.id, 's6');
  assert.equal(q.isDone(), false);
});
test('back() at the start stays on s1', () => {
  const q = new SupportSequence(shuffled());
  assert.equal(q.back()?.id, 's1');
  assert.deepEqual(q.removed(), []);
});
test('summary when done', () => {
  const q = new SupportSequence(shuffled());
  for (let i = 0; i < 6; i++) q.next();
  assert.equal(q.summary(), '6 supports removed · hook untouched');
});
