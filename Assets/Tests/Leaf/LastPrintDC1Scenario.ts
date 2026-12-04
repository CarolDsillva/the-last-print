// DC1: pinching a shelf print brings it out at 100 % with W x H x D shown.
import { Scenario } from 'Leaf.lspkg/Scenarios/scenario/Scenario';
import { expect } from 'Leaf.lspkg/Utils/common/Expect';
import { LastPrintLeafSteps, textOf, activePrint, waitForLens } from './LastPrintLeafSteps';

@component
export class LastPrintDC1Scenario extends Scenario {
  async run(): Promise<void> {
    await waitForLens();
    const steps = new LastPrintLeafSteps();
    expect(activePrint().enabled).toBe(false);
    await steps.tap('ShelfItem_bracket');
    expect(activePrint().enabled).toBe(true);
    expect(textOf('ScaleText')).toBe('100%');
    expect(textOf('SizeText')).toBe('60 × 72 × 28 mm');
    const s = activePrint().getTransform().getWorldScale();
    expect(s.x).toBeCloseTo(1, 3);
  }
}
