// DC4: "Remove supports" walks every support in order, "Back" restores the last one, and it ends
// with "All supports off · hook intact. Sand the marks at the base."
import { Scenario } from 'Leaf.lspkg/Scenarios/scenario/Scenario';
import { expect } from 'Leaf.lspkg/Utils/common/Expect';
import { findSceneObjectByName } from 'Leaf.lspkg/Utils/common/Utils';
import { LastPrintLeafSteps, assistant, waitForLens } from './LastPrintLeafSteps';

@component
export class LastPrintDC4Scenario extends Scenario {
  async run(): Promise<void> {
    await waitForLens();
    const steps = new LastPrintLeafSteps();
    await steps.tap('ShelfItem_bracket');
    await steps.tap('RemoveSupportsButton');
    expect(assistant().indexOf('Step 1 of 6: ') === 0).toBe(true);

    // out of order does nothing
    await steps.tap('Marker_s3');
    expect(assistant().indexOf('Step 1 of 6: ') === 0).toBe(true);

    for (let n = 1; n <= 5; n++) {
      await steps.tap('Marker_s' + n);
      expect(findSceneObjectByName('Marker_s' + n)!.enabled).toBe(false);
      expect(assistant().indexOf(`Step ${n + 1} of 6: `) === 0).toBe(true);
    }

    await steps.tap('BackButton');
    expect(assistant().indexOf('Step 5 of 6: ') === 0).toBe(true);
    expect(findSceneObjectByName('Marker_s5')!.enabled).toBe(true);

    await steps.tap('Marker_s5');
    await steps.tap('Marker_s6');
    expect(assistant()).toBe('All supports off · hook intact. Sand the marks at the base.');
  }
}
