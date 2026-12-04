// DC5: the assistant line always shows the obvious next step.
import { Scenario } from 'Leaf.lspkg/Scenarios/scenario/Scenario';
import { expect } from 'Leaf.lspkg/Utils/common/Expect';
import { LastPrintLeafSteps, assistant, waitForLens } from './LastPrintLeafSteps';

@component
export class LastPrintDC5Scenario extends Scenario {
  async run(): Promise<void> {
    await waitForLens();
    const steps = new LastPrintLeafSteps();
    expect(assistant()).toBe('Pinch a print from the shelf');

    await steps.tap('ShelfItem_bracket');
    expect(assistant()).toBe('Place the print, then pinch two points to check a spot');

    await steps.tap('SpotEdgeLeft');
    expect(assistant()).toBe('Pinch the second point');

    await steps.tap('SpotEdgeRight');
    expect(assistant()).toBe('Check another spot, or pinch Remove supports once it is printed');

    await steps.tap('RemoveSupportsButton');
    expect(assistant()).toBe('Step 1 of 6: Snap off the left lip support with pliers, pulling down');

    await steps.tap('DoneButton');
    expect(assistant()).toBe('Check another spot, or pinch Remove supports once it is printed');

    await steps.tap('ClearButton');
    expect(assistant()).toBe('Place the print, then pinch two points to check a spot');
  }
}
