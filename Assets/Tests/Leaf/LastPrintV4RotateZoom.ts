// v4-DC3: one hand turns the shelf freely with the rotation ring and zooms it smoothly with the
// zoom handle; a direct grab moves it; True size sets it back upright (keeps the yaw).
import { Scenario } from 'Leaf.lspkg/Scenarios/scenario/Scenario';
import { expect } from 'Leaf.lspkg/Utils/common/Expect';
import { sleep } from 'Leaf.lspkg/Utils/common/Utils';
import { LastPrintLeafSteps, badge, enabledInHierarchy, obj, shelfZoom, waitForLens } from './LastPrintLeafSteps';

@component
export class LastPrintV4RotateZoomScenario extends Scenario {
  async run(): Promise<void> {
    await waitForLens();
    const steps = new LastPrintLeafSteps();
    await steps.enterFit();

    // ring: drag sideways -> turns about up (eased, no snapping)
    const q0 = obj('Shelf').getTransform().getWorldRotation();
    const turnedNow = () => quat.angleBetween(q0, obj('Shelf').getTransform().getWorldRotation()) * 180 / Math.PI;
    await steps.dragUntil('RingSegment0', new vec3(0.12, 0, 0), 500, () => turnedNow() > 8);
    await sleep(500);
    const q1 = obj('Shelf').getTransform().getWorldRotation();
    const turned = quat.angleBetween(q0, q1) * 180 / Math.PI;
    expect(turned).toBeGreaterThan(5);
    expect(turned % 90 > 1 && turned % 90 < 89).toBe(true); // free angle, not a 90° step
    expect(enabledInHierarchy('RingLabel')).toBe(false); // the hint goes once it has been used

    // ring up/down tilts it
    await steps.dragUntil('RingSegment0', new vec3(0, 0.08, 0), 500,
      () => obj('Shelf').getTransform().getWorldRotation().multiplyVec3(vec3.up()).dot(vec3.up()) < 0.995);
    await sleep(500);
    const up1 = obj('Shelf').getTransform().getWorldRotation().multiplyVec3(vec3.up());
    expect(up1.dot(vec3.up())).toBeLessThan(0.999); // visibly tilted

    // zoom handle: drag up-right -> grows smoothly, badge goes amber "Zoomed …"
    await steps.dragUntil('ZoomHandle', new vec3(0.1, 0.1, 0), 900, () => shelfZoom() > 1.3);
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
    await steps.dragUntil('Shelf', new vec3(0.1, 0.05, 0), 800,
      () => obj('Shelf').getTransform().getWorldPosition().distance(p0) > 0.8);
    expect(obj('Shelf').getTransform().getWorldPosition().distance(p0)).toBeGreaterThan(0.5);

    // True size: back to 100 % and upright again
    await sleep(700);
    await steps.tap('TrueSizeButton');
    await sleep(300);
    expect(shelfZoom()).toBeCloseTo(1, 3);
    expect(obj('Shelf').getTransform().getWorldRotation().multiplyVec3(vec3.up()).dot(vec3.up())).toBeGreaterThan(0.9999);
  }
}
