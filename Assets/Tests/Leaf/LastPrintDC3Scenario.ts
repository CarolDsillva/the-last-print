// DC3: two pinches on the wall panel give a correct verdict, and it changes on scale and on rotate.
// Green and red are driven here; the amber band (101-103 %) is too narrow to hit with a simulated
// slider drag and is covered by tests/core/session.test.ts.
import { Scenario } from 'Leaf.lspkg/Scenarios/scenario/Scenario';
import { expect } from 'Leaf.lspkg/Utils/common/Expect';
import { LastPrintLeafSteps, textOf, waitForLens } from './LastPrintLeafSteps';

@component
export class LastPrintDC3Scenario extends Scenario {
  async run(): Promise<void> {
    await waitForLens();
    const steps = new LastPrintLeafSteps();
    await steps.bracketAndMeasure();
    expect(textOf('Length')).toBe('62.0 mm');
    expect(textOf('Verdict')).toBe('Print is 60.0 mm here · fits, 2.0 mm spare');

    // scale up until it no longer fits: red, with the fix suggestion
    for (let i = 0; i < 4 && textOf('Verdict').indexOf('too wide') < 0; i++) {
      await steps.dragBy('ScaleSlider', new vec3(0.5, 0, 0), 600);
    }
    const red = textOf('Verdict');
    expect(red.indexOf('too wide · turn it 90° or scale to 103%') >= 0).toBe(true);

    // turn it 90°: the 28 mm side faces the gap, so it fits again
    await steps.tap('TurnButton');
    const turned = textOf('Verdict');
    expect(turned.indexOf('fits') >= 0).toBe(true);
    expect(turned).not.toBe(red);
  }
}
