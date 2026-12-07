// DC5: move and zoom work in the guide (v5: the fit check and Turn 90° moved out; the fit lives in
// Preview & Fit). The zoom icon toggles 3× and back to true size.
import { Scenario } from 'Leaf.lspkg/Scenarios/scenario/Scenario';
import { expect } from 'Leaf.lspkg/Utils/common/Expect';
import { sleep } from 'Leaf.lspkg/Utils/common/Utils';
import { LastPrintLeafSteps, enabledInHierarchy, obj, printScale, waitForLens } from './LastPrintLeafSteps';

@component
export class LastPrintDC5Scenario extends Scenario {
  async run(): Promise<void> {
    await waitForLens();
    await new LastPrintLeafSteps().enterGuide(); // v4: the lens opens on the home screen
    const steps = new LastPrintLeafSteps();
    await steps.pullToCentre();

    // the guide has no wall-spot stand-in, Turn 90° or Clear any more
    expect(enabledInHierarchy('WallPanel')).toBe(false);
    expect(enabledInHierarchy('TurnButton')).toBe(false);
    expect(enabledInHierarchy('ClearButton')).toBe(false);

    // move: grab and drag
    const before = obj('Print').getTransform().getWorldPosition();
    await steps.dragUntil('Print', new vec3(0.1, 0.05, 0), 400,
      () => obj('Print').getTransform().getWorldPosition().distance(before) > 0.8);
    expect(obj('Print').getTransform().getWorldPosition().distance(before)).toBeGreaterThan(0.5);

    // zoom: 3x for a closer look, then eases back to true size
    await steps.tap('ZoomButton');
    await sleep(300);
    expect(printScale()).toBeCloseTo(3, 2);
    await steps.tap('ZoomButton');
    await sleep(300);
    expect(printScale()).toBeCloseTo(1, 2);
  }
}
