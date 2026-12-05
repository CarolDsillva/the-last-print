// v4-DC4: zoomed, the fit check waits ("Tap True size to check the fit."); True size eases back to
// 100 %, keeps the rotation, settles on the desk, and the niche verdicts come back:
// niche A 170 mm red (4.3 mm too wide), niche B 185 mm green (fits, 10.7 mm spare), each with a
// true-size ghost of the shelf standing in the niche (hidden while zoomed).
// v5 E: only a green verdict shows "Print it → Support guide", which opens the guide with the
// practice-part note under the strip.
import { Scenario } from 'Leaf.lspkg/Scenarios/scenario/Scenario';
import { expect } from 'Leaf.lspkg/Utils/common/Expect';
import { sleep } from 'Leaf.lspkg/Utils/common/Utils';
import { PRACTICE_NOTE } from '../../Scripts/LastPrintMain';
import { LastPrintLeafSteps, badge, enabledInHierarchy, fitAssistant, obj, shelfZoom, textOf, waitForLens } from './LastPrintLeafSteps';

@component
export class LastPrintV4TrueSizeFitScenario extends Scenario {
  async run(): Promise<void> {
    await waitForLens();
    const steps = new LastPrintLeafSteps();
    await steps.enterFit();

    // at true size: niche A is a little too narrow (red)
    await steps.tap('FitASpotEdgeLeft');
    await steps.tap('FitASpotEdgeRight');
    expect(textOf('FitALength')).toBe('170.0 mm');
    expect(textOf('FitAVerdict')).toBe('4.3 mm too wide · scale to 97%');
    expect(enabledInHierarchy('FitAGhost')).toBe(true);
    expect(enabledInHierarchy('FitAGhostOverhang0')).toBe(true);
    expect(enabledInHierarchy('PrintItButton')).toBe(false); // red: no link

    // zoom in: no verdict, the assistant asks for True size
    await steps.dragBy('ZoomHandle', new vec3(0.1, 0.1, 0), 900);
    await sleep(600);
    expect(shelfZoom()).toBeGreaterThan(1.2);
    expect(badge().indexOf('not true size') >= 0).toBe(true);
    expect(textOf('FitAVerdict')).toBe('');
    expect(fitAssistant()).toBe('Tap True size to check the fit.');
    expect(enabledInHierarchy('FitAGhost')).toBe(false);

    // True size: eases back (mid-way it is between), keeps rotation, rests on the desk
    const rot = obj('Shelf').getTransform().getWorldRotation();
    const zoomed = shelfZoom();
    await steps.tap('TrueSizeButton');
    expect(shelfZoom()).toBeCloseTo(1, 3);
    expect(zoomed).toBeGreaterThan(1.2);
    expect(quat.angleBetween(rot, obj('Shelf').getTransform().getWorldRotation())).toBeLessThan(0.01);
    expect(badge()).toBe('True size · 100%');
    const deskTop = obj('Desk').getTransform().getWorldPosition().y;
    expect(obj('Shelf').getTransform().getWorldPosition().y - 5.95 / 2 - deskTop).toBeCloseTo(0, 1);

    // the fit check works again: A red, and niche B fits (green)
    expect(textOf('FitAVerdict')).toBe('4.3 mm too wide · scale to 97%');
    await steps.tap('FitBSpotEdgeLeft');
    await steps.tap('FitBSpotEdgeRight');
    expect(textOf('FitBLength')).toBe('185.0 mm');
    expect(textOf('FitBVerdict')).toBe('Print is 174.3 mm here · fits, 10.7 mm spare');
    expect(enabledInHierarchy('FitBGhost')).toBe(true);
    expect(enabledInHierarchy('FitBGhostClearance0')).toBe(true);
    expect(enabledInHierarchy('FitAGhost')).toBe(true);

    // v5 E: green -> the link shows; it opens the Support Removal Guide
    expect(enabledInHierarchy('PrintItButton')).toBe(true);
    await steps.tap('PrintItButton');
    await sleep(600);
    expect(obj('LastPrint').enabled).toBe(true);
    expect(enabledInHierarchy('FitColumn')).toBe(false);
    await steps.pullToCentre();
    expect(textOf('StepTitle')).toBe('Before you start');
    expect(textOf('PracticeNote')).toBe(PRACTICE_NOTE);
  }
}
