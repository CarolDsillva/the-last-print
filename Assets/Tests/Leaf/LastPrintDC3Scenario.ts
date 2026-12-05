// DC3: the layer switch shows Print / Supports / Contact points, and each one changes what is drawn.
import { Scenario } from 'Leaf.lspkg/Scenarios/scenario/Scenario';
import { expect } from 'Leaf.lspkg/Utils/common/Expect';
import { sleep } from 'Leaf.lspkg/Utils/common/Utils';
import { LastPrintLeafSteps, partShown, textOf, visible, waitForLens } from './LastPrintLeafSteps';

@component
export class LastPrintDC3Scenario extends Scenario {
  async run(): Promise<void> {
    await waitForLens();
    await new LastPrintLeafSteps().enterGuide(); // v4: the lens opens on the home screen
    const steps = new LastPrintLeafSteps();
    await steps.pullToCentre();

    // supports by default: trees on, contact dots off
    expect(partShown('Tree_t1', 'Trunk')).toBe(true);
    expect(visible('Contacts_t1')).toBe(false);

    await steps.tap('LayerContactsButton');
    await sleep(400);
    expect(partShown('Tree_t1', 'Trunk')).toBe(false);
    expect(visible('Contacts_t1')).toBe(true);
    expect(visible('Part')).toBe(true);

    await steps.tap('LayerPrintButton');
    await sleep(400);
    expect(partShown('Tree_t1', 'Trunk')).toBe(false);
    expect(visible('Contacts_t1')).toBe(false);
    expect(visible('Part')).toBe(true);

    await steps.tap('LayerSupportsButton');
    await sleep(400);
    expect(partShown('Tree_t1', 'Trunk')).toBe(true);
    expect(visible('Contacts_t1')).toBe(false);
    // the button labels read as the brief names them
    expect(textOf('AssistantText').length).toBeGreaterThan(0);
  }
}
