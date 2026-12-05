import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SUPPORT_TREES, treeShapes, removalSteps, contactPoints, TIP_RADIUS_CM, FOOTPRINT_RADIUS_CM,
  HOW_TO_TWIST, HOW_TO_SNIP, HOW_TO_CAREFUL } from '../../Assets/Scripts/core/trees';
import { PART } from '../../Assets/Scripts/core/part';

const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

test('every tree stands on a round footprint on the plate, clear of the pillar, and splits below its tips', () => {
  for (const t of treeShapes()) {
    assert.equal(t.foot.y, 0);
    assert.ok(t.foot.x - FOOTPRINT_RADIUS_CM >= PART.pillar.maxX, `${t.id} foot clear of the pillar`);
    assert.ok(t.split.y > 0 && t.split.y < Math.min(...t.tips.map(p => p.y)), t.id);
  }
});
test('footprints do not overlap', () => {
  const s = treeShapes();
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) {
    const d = Math.hypot(s[i].foot.x - s[j].foot.x, s[i].foot.z - s[j].foot.z);
    assert.ok(d >= 2 * FOOTPRINT_RADIUS_CM, `${s[i].id}/${s[j].id}`);
  }
});
test('every tip touches the part: the 20 x 20 mm underside, or the pillar inner face below it', () => {
  for (const { id, p } of contactPoints()) {
    const onUnder = near(p.y + TIP_RADIUS_CM, PART.undersideY) && p.x >= PART.arm.minX && p.x <= PART.arm.maxX && Math.abs(p.z) <= PART.halfDepth;
    const onFace = near(p.x - TIP_RADIUS_CM, PART.arm.minX) && p.y < PART.undersideY && Math.abs(p.z) <= PART.halfDepth;
    assert.ok(onUnder || onFace, `${id} tip at ${p.x},${p.y},${p.z}`);
  }
});
test('trunks are about 14.9 mm tall (plate to underside)', () => {
  assert.ok(near(PART.undersideY, 1.485));
});
test('five steps in the safe order: free edge, toward the pillar, middle, then the junction group', () => {
  const steps = removalSteps();
  assert.equal(steps.length, 5);
  const byId = Object.fromEntries(treeShapes().map(t => [t.id, t]));
  const meanX = (n: number) => { const ts = steps[n - 1].trees.map(id => byId[id]); return ts.reduce((s, t) => s + t.foot.x, 0) / ts.length; };
  assert.ok(meanX(1) > meanX(2) && meanX(2) > meanX(3), 'steps 1-3 move from the free edge toward the pillar');
  assert.ok(steps[3].trees.every(id => Math.abs(byId[id].foot.z) < 1e-9), 'step 4 is under the middle');
  assert.ok(steps[4].trees.every(id => byId[id].foot.x < meanX(3)), 'step 5 is at the pillar junction');
});
test('the junction group is denser and shorter-branched than the rest', () => {
  const s = treeShapes();
  const junction = s.filter(t => t.step === 5);
  assert.ok(junction.length >= 4);
  const branch = (t: (typeof s)[0]) => Math.min(...t.tips.map(p => p.y)) - t.split.y;
  assert.ok(junction.every(t => branch(t) <= 0.3));
  assert.ok(s.filter(t => t.step < 5).every(t => branch(t) >= 0.5));
  const spacing = Math.abs(junction[1].foot.z - junction[0].foot.z);
  assert.ok(spacing < 1.2, 'closer together than the outer pairs');
});
test('only the last step is careful; how-to lines follow the brief', () => {
  const steps = removalSteps();
  assert.deepEqual(steps.map(s => s.careful), [false, false, false, false, true]);
  assert.deepEqual(steps.map(s => s.howTo), [HOW_TO_TWIST, HOW_TO_TWIST, HOW_TO_TWIST, HOW_TO_SNIP, HOW_TO_CAREFUL]);
});
test('every tree comes off in exactly one step', () => {
  const ids = removalSteps().flatMap(s => s.trees).sort();
  assert.deepEqual(ids, SUPPORT_TREES.map(t => t.id).sort());
});
