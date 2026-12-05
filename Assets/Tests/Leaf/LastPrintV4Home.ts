// v4-DC1: the lens opens on a polished home screen: title, subtitle, two glass cards with their
// models floating and slowly turning above them; the modes stay hidden until a card is pinched.
import { Scenario } from 'Leaf.lspkg/Scenarios/scenario/Scenario';
import { expect } from 'Leaf.lspkg/Utils/common/Expect';
import { sleep } from 'Leaf.lspkg/Utils/common/Utils';
import { enabledInHierarchy, obj, textOf, waitForLens } from './LastPrintLeafSteps';

@component
export class LastPrintV4HomeScenario extends Scenario {
  async run(): Promise<void> {
    await waitForLens();
    expect(textOf('HomeTitle')).toBe('The Last Print');
    expect(textOf('HomeSubtitle')).toBe('Your 3D printing assistant.');
    expect(textOf('FitCardTitle')).toBe('Preview & Fit');
    expect(textOf('FitCardLine')).toBe('See it at real size and check it fits.');
    expect(textOf('GuideCardTitle')).toBe('Support Removal Guide');
    expect(textOf('GuideCardLine')).toBe('Step by step, without breaking your print.');
    // faded in fully (300 ms) and the cards sit side by side without overlapping
    const title = obj('HomeTitle').getComponent('Component.Text') as Text;
    expect(title.textFill.color.a).toBeCloseTo(1, 2);
    const a = obj('FitCardRoot').getTransform().getWorldPosition();
    const b = obj('GuideCardRoot').getTransform().getWorldPosition();
    expect(b.x - a.x).toBeGreaterThan(14);
    // both models present and turning
    expect(enabledInHierarchy('ShelfMiniMesh')).toBe(true);
    expect(enabledInHierarchy('PartMiniBody')).toBe(true);
    const q0 = obj('FitCardModel').getTransform().getLocalRotation();
    await sleep(500);
    const q1 = obj('FitCardModel').getTransform().getLocalRotation();
    expect(quat.angleBetween(q0, q1)).toBeGreaterThan(0.05);
    // the modes wait behind the cards
    expect(enabledInHierarchy('PreviewFit')).toBe(false);
    expect(enabledInHierarchy('LastPrint')).toBe(false);
  }
}
