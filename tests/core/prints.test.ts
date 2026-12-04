import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRINTS, demoPrint, sizeLabel, scaleLabel } from '../../Assets/Scripts/core/prints';
import { SupportSequence, stepNumber } from '../../Assets/Scripts/core/supports';

test('shelf has three prints and exactly one demo', () => {
  assert.equal(PRINTS.length, 3);
  assert.equal(PRINTS.filter(p => p.isDemo).length, 1);
});
test('demo print is 6-8 cm and has a fragile hook', () => {
  const d = demoPrint();
  const maxCm = Math.max(d.sizeMm.w, d.sizeMm.h, d.sizeMm.d) / 10;
  assert.ok(maxCm >= 6 && maxCm <= 8, `max ${maxCm} cm`);
  assert.equal(d.fragile?.label, 'hook');
});
test('supports touching the fragile feature come last', () => {
  const ordered = [...demoPrint().supports].sort((a, b) => a.order - b.order);
  const firstFragile = ordered.findIndex(s => s.touchesFragile);
  assert.ok(firstFragile > 0);
  assert.ok(ordered.slice(firstFragile).every(s => s.touchesFragile));
});
test('size and scale labels', () => {
  assert.equal(sizeLabel(demoPrint()), '60 × 72 × 28 mm');
  assert.equal(sizeLabel(demoPrint(), 0.5), '30 × 36 × 14 mm');
  assert.equal(scaleLabel(1), '100%');
  assert.equal(scaleLabel(0.94), '94%');
});
test('sequence walks demo supports with step numbers', () => {
  const q = new SupportSequence([...demoPrint().supports].reverse());
  assert.equal(stepNumber(q), 1);
  assert.equal(q.current()?.id, 's1');
  q.next(); q.next();
  assert.equal(stepNumber(q), 3);
  q.back();
  assert.equal(stepNumber(q), 2);
  for (let i = 0; i < 10; i++) q.next();
  assert.equal(stepNumber(q), 0);
});
