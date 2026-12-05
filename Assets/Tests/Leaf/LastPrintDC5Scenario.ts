// DC5: move, rotate, zoom and the fit check work.
import { Scenario } from 'Leaf.lspkg/Scenarios/scenario/Scenario';
import { expect } from 'Leaf.lspkg/Utils/common/Expect';
import { sleep } from 'Leaf.lspkg/Utils/common/Utils';
import { LastPrintLeafSteps, obj, printScale, textOf, waitForLens } from './LastPrintLeafSteps';

@component
export class LastPrintDC5Scenario extends Scenario {
  async run(): Promise<void> {
    await waitForLens();
    await new LastPrintLeafSteps().enterGuide(); // v4: the lens opens on the home screen
    const steps = new LastPrintLeafSteps();
    await steps.pullToCentre();

    // move: grab and drag
    const before = obj('Print').getTransform().getWorldPosition();
    await steps.dragBy('Print', new vec3(0.1, 0.05, 0), 400);
    expect(obj('Print').getTransform().getWorldPosition().distance(before)).toBeGreaterThan(0.5);

    // fit check on the 25 mm spot: the 29 mm side is too wide
    await steps.tap('SpotEdgeLeft');
    await steps.tap('SpotEdgeRight');
    expect(textOf('Length')).toBe('25.0 mm');
    expect(textOf('Verdict').indexOf('too wide · turn it 90°') >= 0).toBe(true);

    // rotate: Turn 90° (eased); the 20 mm side now faces the gap, so it fits
    await steps.tap('TurnButton');
    await sleep(300);
    const q = obj('Print').getTransform().getWorldRotation();
    expect(Math.abs(q.y)).toBeGreaterThan(0.6); // a quarter turn about up (the drag may add a slight tilt)
    expect(textOf('Verdict').indexOf('fits') >= 0).toBe(true);

    // zoom: 3x for a closer look, then eases back to true size
    await steps.tap('ZoomButton');
    await sleep(300);
    expect(printScale()).toBeCloseTo(3, 2);
    await steps.tap('ZoomButton');
    await sleep(300);
    expect(printScale()).toBeCloseTo(1, 2);
    // zoom never changes the verdict (true size only)
    expect(textOf('Verdict').indexOf('fits') >= 0).toBe(true);
  }
}
