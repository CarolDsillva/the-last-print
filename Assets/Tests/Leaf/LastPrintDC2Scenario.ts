// DC2: supports look like PLA tree supports: round footprints, grey trunks splitting into branches,
// magenta tips under the overhang, and a denser group of short branches at the pillar junction.
import { Scenario } from 'Leaf.lspkg/Scenarios/scenario/Scenario';
import { expect } from 'Leaf.lspkg/Utils/common/Expect';
import { LastPrintLeafSteps, colorOf, obj, partShown, waitForLens } from './LastPrintLeafSteps';
import { treeShapes } from '../../Scripts/core/trees';

@component
export class LastPrintDC2Scenario extends Scenario {
  async run(): Promise<void> {
    await waitForLens();
    await new LastPrintLeafSteps().enterGuide(); // v4: the lens opens on the home screen
    await new LastPrintLeafSteps().pullToCentre();

    const shapes = treeShapes();
    expect(shapes.length).toBe(11);
    for (const s of shapes) {
      // each tree is drawn: footprint + trunk + branches (Trunk mesh) and its tips
      expect(partShown('Tree_' + s.id, 'Trunk')).toBe(true);
      expect(partShown('Tree_' + s.id, 'Tips')).toBe(true);
      // trunk splits below its tips, which sit under the part
      expect(s.split.y).toBeLessThan(Math.min(...s.tips.map(p => p.y)));
      const pos = obj('Tree_' + s.id).getTransform().getLocalPosition();
      expect(pos.y).toBeCloseTo(0, 3);
    }
    // grey trunks (a mid-light grey so they read on a light room), magenta tips
    const trunk = colorOf('Tree_t1', 'Trunk');
    expect(trunk.r).toBeGreaterThan(0.6);
    expect(Math.abs(trunk.r - trunk.b)).toBeLessThan(0.1);
    const tip = colorOf('Tree_t1', 'Tips');
    expect(tip.r).toBeGreaterThan(0.9);
    expect(tip.g).toBeLessThan(0.5);
    expect(tip.b).toBeGreaterThan(0.7);

    // the denser group at the pillar junction: 4 short-branched trees close together
    const junction = shapes.filter(s => s.foot.x < 0);
    expect(junction.length).toBe(4);
    for (const s of junction) expect(Math.min(...s.tips.map(p => p.y)) - s.split.y).toBeLessThan(0.3);
    expect(Math.abs(junction[1].foot.z - junction[0].foot.z)).toBeLessThan(0.6);
  }
}
