// The Last Print - MeasurePoint: code-authored bright cyan sphere, 1.5 cm diameter, centred on
// its origin (marks the pinched point itself, so it is NOT grounded).
import { MeshPart, PALETTE, RGBA, hideForeignVisuals, namedColor } from './meshKit';

export const MEASURE_POINT_RADIUS_CM = 0.75;

@component
export class MeasurePointMesh extends BaseScriptComponent {
  @input
  @hint('Bright material (vertex-colour capable; unlit reads best on the additive display)')
  material: Material;

  @input
  @hint('Disable the proxy GLB RenderMeshVisuals already on this object/children')
  hideProxyVisuals: boolean = true;

  private ball: MeshPart;

  onAwake(): void {
    this.ball = new MeshPart(this.sceneObject, 'MeasureBall', this.material ?? null, PALETTE.cyan,
      (g, c) => g.sphere(0, 0, 0, MEASURE_POINT_RADIUS_CM, 12, 20, c));
    if (this.hideProxyVisuals) hideForeignVisuals(this.sceneObject, [this.ball.visual]);
    if (!this.material) print('[MeasurePointMesh] WARNING: no material wired; mesh will not render');
  }

  setColor(color: string | RGBA): void {
    const c = typeof color === 'string' ? namedColor(color) : color;
    if (c) this.ball.setColor(c);
  }
}
