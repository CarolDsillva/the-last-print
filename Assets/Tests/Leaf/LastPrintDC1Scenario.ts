// DC1: the print starts small at the side; pulling it to the centre grows it to true size.
import { Scenario } from 'Leaf.lspkg/Scenarios/scenario/Scenario';
import { expect } from 'Leaf.lspkg/Utils/common/Expect';
import { LastPrintLeafSteps, assistant, obj, printScale, scanSeen, textOf, waitForLens } from './LastPrintLeafSteps';

@component
export class LastPrintDC1Scenario extends Scenario {
  async run(): Promise<void> {
    await waitForLens();
    await new LastPrintLeafSteps().enterGuide(); // v4: the lens opens on the home screen
    const zone = obj('SnapZone').getTransform().getWorldPosition();
    const start = obj('Print').getTransform().getWorldPosition();
    // small, to the side, with the pull hint and no guide yet
    expect(printScale()).toBeCloseTo(0.35, 2);
    expect(start.x - zone.x).toBeGreaterThan(8);
    expect(assistant()).toBe('Grab the print and pull it to the centre.');
    expect(obj('Card').enabled).toBe(false);
    expect(obj('ViewRow').enabled).toBe(false);

    const steps = new LastPrintLeafSteps();
    await steps.pullToCentre();

    // snapped into the ring at true size; the layer switch and the card faded in
    expect(obj('Print').getTransform().getWorldPosition().distance(zone)).toBeLessThan(0.1);
    expect(printScale()).toBeCloseTo(1, 3);
    expect(obj('Card').enabled).toBe(true);
    expect(obj('ViewRow').enabled).toBe(true);
    expect(textOf('StepTitle')).toBe('Before you start');
    // v5 A: the simulated scan played, said "Print recognised", labelled itself, and auto-continued
    expect(scanSeen.recognised).toBe(true);
    expect(scanSeen.note).toBe('Simulated in preview');
    expect(obj('Scan').enabled).toBe(false);
    expect(assistant()).toBe('True size, supports and all. Read the card, then pinch Done.');
  }
}
