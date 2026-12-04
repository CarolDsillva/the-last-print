import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SUPPORT_TREES, treeShapes, contactPoints, removalSteps, HOW_TO_CAREFUL, HOW_TO_SNIP, HOW_TO_TWIST } from '../../Assets/Scripts/core/trees';
import { centreAt, TUBE } from '../../Assets/Scripts/core/tube';

test('every tree stands on a footprint on the plate and splits below its tips', () => {
  for (const t of treeShapes()) {
    assert.equal(t.foot.y, 0, t.id);
    assert.equal(t.split.x, t.foot.x);
    assert.ok(t.split.y > 0 && t.split.y < Math.min(...t.tips.map(p => p.y)), t.id);
  }
});
test('tips touch the tube from below (within the tube radius of the centreline or on the low cap)', () => {
  for (const c of contactPoints()) {
    let best = Infinity;
    for (let a = TUBE.endDeg; a <= TUBE.startDeg; a += 0.5) {
      const q = centreAt(a);
      best = Math.min(best, Math.hypot(c.p.x - q.x, c.p.y - q.y, c.p.z - q.z));
    }
    assert.ok(best <= TUBE.radiusCm + 0.05, `${c.id} tip ${best.toFixed(2)} cm from the centreline`);
  }
});
test('the low end has a denser group of short trees', () => {
  const shapes = treeShapes();
  const low = shapes.filter(t => t.foot.x < -1.5);
  assert.ok(low.length >= 4, `${low.length} trees under the low end`);
  for (const t of low) assert.ok(Math.max(...t.tips.map(p => p.y)) < 2.1, `${t.id} is short`);
});
test('six steps in the safe order: high end first, the careful low-end group last', () => {
  const steps = removalSteps();
  assert.deepEqual(steps.map(s => s.n), [1, 2, 3, 4, 5, 6]);
  const shapes = Object.fromEntries(treeShapes().map(t => [t.id, t]));
  const meanX = (ids: string[]) => ids.reduce((s, id) => s + shapes[id].foot.x, 0) / ids.length;
  assert.ok(meanX(steps[0].trees) > 2.5, 'step 1 is the outer high end');
  for (let k = 1; k < 4; k++) assert.ok(meanX(steps[k].trees) < meanX(steps[k - 1].trees), `step ${k + 1} moves toward the low end`);
  assert.ok(Math.min(...steps[4].trees.flatMap(id => shapes[id].tips.map(p => p.y))) > 3.5, 'step 5 is under the curve');
  assert.ok(meanX(steps[5].trees) < -1.5, 'step 6 is under the low end');
  assert.deepEqual(steps.map(s => s.careful), [false, false, false, false, false, true]);
});
test('how-to lines: twist, snip under the curve, careful at the end', () => {
  const steps = removalSteps();
  assert.deepEqual(steps.map(s => s.howTo), [HOW_TO_TWIST, HOW_TO_TWIST, HOW_TO_TWIST, HOW_TO_TWIST, HOW_TO_SNIP, HOW_TO_CAREFUL]);
  assert.equal(HOW_TO_CAREFUL, 'Go slowly here. Support the print with your other hand.');
});
test('every tree belongs to exactly one step', () => {
  const all = removalSteps().flatMap(s => s.trees).sort();
  assert.deepEqual(all, SUPPORT_TREES.map(t => t.id).sort());
});
