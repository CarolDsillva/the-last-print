// v4-DC2: Preview & Fit opens with the perfume shelf upright at true size (17.4 x 5.95 x 6.4 cm),
// turned about 28° so its front lip, floor and back panel read, resting on the desk stand-in,
// badge "True size · 100%".
import { Scenario } from 'Leaf.lspkg/Scenarios/scenario/Scenario';
import { expect } from 'Leaf.lspkg/Utils/common/Expect';
import { LastPrintLeafSteps, badge, enabledInHierarchy, fitAssistant, obj, shelfZoom, waitForLens } from './LastPrintLeafSteps';

@component
export class LastPrintV4FitTrueSizeScenario extends Scenario {
  async run(): Promise<void> {
    await waitForLens();
    await new LastPrintLeafSteps().enterFit();
    expect(enabledInHierarchy('PreviewFit')).toBe(true);
    expect(enabledInHierarchy('Home')).toBe(false);
    expect(shelfZoom()).toBeCloseTo(1, 3);
    expect(badge()).toBe('True size · 100%');
    expect(fitAssistant()).toBe('Grab it, turn it with the ring, zoom with the handle. Pinch two edges of a niche to check the fit.');
    // upright (no tilt) and turned 25-30° about up
    const shelf = obj('Shelf').getTransform();
    const q = shelf.getWorldRotation();
    expect(q.multiplyVec3(vec3.up()).dot(vec3.up())).toBeGreaterThan(0.9999);
    const yawDeg = Math.abs(quat.angleBetween(q, quat.quatIdentity())) * 180 / Math.PI;
    expect(yawDeg).toBeGreaterThan(25);
    expect(yawDeg).toBeLessThan(30.5);
    const mesh = (obj('ShelfModel').getComponent('Component.RenderMeshVisual') as RenderMeshVisual).mesh;
    const size = mesh.aabbMax.sub(mesh.aabbMin).uniformScale(0.1); // mm -> cm at true size
    expect(size.x).toBeCloseTo(17.43, 1);
    expect(size.y).toBeCloseTo(5.95, 1);
    expect(size.z).toBeCloseTo(6.38, 1);
    // rests on the desk: base (centre - half height) on the desk top
    const deskTop = obj('Desk').getTransform().getWorldPosition().y;
    expect(shelf.getWorldPosition().y - size.y / 2 - deskTop).toBeCloseTo(0, 1);
  }
}
