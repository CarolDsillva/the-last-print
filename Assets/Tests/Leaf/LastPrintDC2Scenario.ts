// DC2: the print can be moved (grab), rotated (Turn 90°) and scaled (slider), with the percentage shown.
import { Scenario } from 'Leaf.lspkg/Scenarios/scenario/Scenario';
import { expect } from 'Leaf.lspkg/Utils/common/Expect';
import { LastPrintLeafSteps, textOf, activePrint, waitForLens } from './LastPrintLeafSteps';

@component
export class LastPrintDC2Scenario extends Scenario {
  async run(): Promise<void> {
    await waitForLens();
    const steps = new LastPrintLeafSteps();
    await steps.tap('ShelfItem_bracket');

    // grab and move
    const before = activePrint().getTransform().getWorldPosition();
    await steps.dragBy('ActivePrint', new vec3(0.4, 0.2, 0), 600);
    const after = activePrint().getTransform().getWorldPosition();
    expect(after.distance(before)).toBeGreaterThan(1);

    // Turn 90° about up
    await steps.tap('TurnButton');
    const q = activePrint().getTransform().getWorldRotation();
    expect(Math.abs(q.y)).toBeCloseTo(0.7071, 2);
    expect(Math.abs(q.w)).toBeCloseTo(0.7071, 2);

    // scale with the slider: the percentage moves off 100 % and the size follows
    await steps.dragBy('ScaleSlider', new vec3(0.3, 0, 0), 600);
    const pct = textOf('ScaleText');
    expect(pct.endsWith('%')).toBe(true);
    expect(pct).not.toBe('100%');
    expect(textOf('SizeText')).not.toBe('60 × 72 × 28 mm');
  }
}
