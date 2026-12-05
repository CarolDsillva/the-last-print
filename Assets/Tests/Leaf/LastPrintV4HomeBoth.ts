// v4-DC6: the Home button works from both modes.
import { Scenario } from 'Leaf.lspkg/Scenarios/scenario/Scenario';
import { expect } from 'Leaf.lspkg/Utils/common/Expect';
import { sleep } from 'Leaf.lspkg/Utils/common/Utils';
import { LastPrintLeafSteps, enabledInHierarchy, waitForLens } from './LastPrintLeafSteps';

@component
export class LastPrintV4HomeBothScenario extends Scenario {
  async run(): Promise<void> {
    await waitForLens();
    const steps = new LastPrintLeafSteps();

    await steps.enterFit();
    expect(enabledInHierarchy('PreviewFit')).toBe(true);
    await steps.tap('FitHomeButton');
    await sleep(400);
    expect(enabledInHierarchy('Home')).toBe(true);
    expect(enabledInHierarchy('PreviewFit')).toBe(false);

    await steps.enterGuide();
    expect(enabledInHierarchy('LastPrint')).toBe(true);
    expect(enabledInHierarchy('Home')).toBe(false);
    await steps.tap('HomeButton');
    await sleep(400);
    expect(enabledInHierarchy('Home')).toBe(true);
    expect(enabledInHierarchy('LastPrint')).toBe(false);
    expect(enabledInHierarchy('PreviewFit')).toBe(false);
  }
}
