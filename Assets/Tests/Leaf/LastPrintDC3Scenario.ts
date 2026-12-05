// DC3: one View toggle cycles Print -> Supports -> Contact points (its label is the current layer),
// and each layer changes what is drawn. v5: replaces the three layer buttons.
import { Scenario } from 'Leaf.lspkg/Scenarios/scenario/Scenario';
import { expect } from 'Leaf.lspkg/Utils/common/Expect';
import { sleep } from 'Leaf.lspkg/Utils/common/Utils';
import { LastPrintLeafSteps, partShown, textOf, viewLabel, visible, waitForLens } from './LastPrintLeafSteps';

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

    expect(viewLabel()).toBe('View: Supports');
    await steps.tap('ViewButton');
    await sleep(400);
    expect(partShown('Tree_t1', 'Trunk')).toBe(false);
    expect(visible('Contacts_t1')).toBe(true);
    expect(visible('Part')).toBe(true);

    expect(viewLabel()).toBe('View: Contact points');
    await steps.tap('ViewButton');
    await sleep(400);
    expect(partShown('Tree_t1', 'Trunk')).toBe(false);
    expect(visible('Contacts_t1')).toBe(false);
    expect(visible('Part')).toBe(true);

    expect(viewLabel()).toBe('View: Print');
    await steps.tap('ViewButton');
    await sleep(400);
    expect(partShown('Tree_t1', 'Trunk')).toBe(true);
    expect(visible('Contacts_t1')).toBe(false);
    // the button labels read as the brief names them
    expect(viewLabel()).toBe('View: Supports');
    expect(textOf('AssistantText').length).toBeGreaterThan(0);
  }
}
