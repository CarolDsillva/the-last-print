// v4-DC3: one hand turns the shelf freely with the rotation ring and zooms it smoothly with the
// zoom handle; a direct grab moves it.
import { Scenario } from 'Leaf.lspkg/Scenarios/scenario/Scenario';
import { expect } from 'Leaf.lspkg/Utils/common/Expect';
import { sleep } from 'Leaf.lspkg/Utils/common/Utils';
import { LastPrintLeafSteps, badge, obj, shelfZoom, waitForLens } from './LastPrintLeafSteps';

@component
export class LastPrintV4RotateZoomScenario extends Scenario {
  async run(): Promise<void> {
    await waitForLens();
    const steps = new LastPrintLeafSteps();
    await steps.enterFit();

    // ring: drag sideways -> turns about up (eased, no snapping)
    const q0 = obj('Shelf').getTransform().getWorldRotation();
    await steps.dragBy('RingSegment0', new vec3(0.12, 0, 0), 500);
    await sleep(500);
    const q1 = obj('Shelf').getTransform().getWorldRotation();
    const turned = quat.angleBetween(q0, q1) * 180 / Math.PI;
    expect(turned).toBeGreaterThan(5);
    expect(turned % 90 > 1 && turned % 90 < 89).toBe(true); // free angle, not a 90° step

    // zoom handle: drag up-right -> grows smoothly, badge goes amber "Zoomed …"
    await steps.dragBy('ZoomHandle', new vec3(0.1, 0.1, 0), 900);
    await sleep(600);
    const z = shelfZoom();
    expect(z).toBeGreaterThan(1.2);
    expect(z).toBeLessThan(3.01);
    expect(badge()).toBe(`Zoomed ${Math.round(z * 100)}% · not true size`);
    // and down-left shrinks it again
    await steps.dragBy('ZoomHandle', new vec3(-0.06, -0.06, 0), 400);
    await sleep(600);
    expect(shelfZoom()).toBeLessThan(z);

    // grab: a direct pinch moves it
    const p0 = obj('Shelf').getTransform().getWorldPosition();
    await steps.dragBy('Shelf', new vec3(0.1, 0.05, 0), 800);
    expect(obj('Shelf').getTransform().getWorldPosition().distance(p0)).toBeGreaterThan(0.5);
  }
}
