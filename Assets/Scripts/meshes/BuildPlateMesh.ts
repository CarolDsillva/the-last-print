// The Last Print - BuildPlateProxy: code-authored flat 22 x 0.6 x 22 cm printer build plate,
// lying face-up (origin = plate centre at its underside, min-Y = 0, top surface y = 0.6).
// Parts: "PlateBody" (warm grey + lighter border), "FirstLayerOutline" (thin cyan outline of
// the clip footprint, twin-local x +-2.5, z +-1.25, centred on the plate) and
// "LiftingCorner" (separately colorable red segment at the +X/+Z corner = clipData
// FIRST_LAYER centre {2.2, 0, 1.0}). Place PrintedClipProxy at the plate centre (y = 0.6) and
// its footprint lines up with the outline.
import { MeshPart, PALETTE, RGBA, hideForeignVisuals, namedColor } from './meshKit';
import { CLIP } from './clipGeometry';

export const PLATE = { size: 22, thick: 0.6, border: 0.8, line: 0.12, ink: 0.02, corner: 0.9 };

@component
export class BuildPlateMesh extends BaseScriptComponent {
  @input
  @hint('Matte material (vertex-colour capable)')
  material: Material;

  @input
  @hint('Disable the proxy GLB RenderMeshVisuals already on this object/children')
  hideProxyVisuals: boolean = true;

  private body: MeshPart;
  private outline: MeshPart;
  private corner: MeshPart;

  onAwake(): void {
    const mat = this.material ?? null;
    const h = PLATE.size / 2, T = PLATE.thick, b = PLATE.border, ink = PLATE.ink;
    const base = T - ink; // body top; border + lines sit in the last 0.02 cm
    this.body = new MeshPart(this.sceneObject, 'PlateBody', mat, PALETTE.plateGrey, (g, c) => {
      g.boxMinMax(-h + b, 0, -h + b, h - b, base, h - b, c); // inner textured field
      const bc: RGBA = PALETTE.plateBorder;
      g.boxMinMax(-h, 0, -h, h, T, -h + b, bc); // -Z border
      g.boxMinMax(-h, 0, h - b, h, T, h, bc); // +Z border
      g.boxMinMax(-h, 0, -h + b, -h + b, T, h - b, bc); // -X border
      g.boxMinMax(h - b, 0, -h + b, h, T, h - b, bc); // +X border
    });
    const x = CLIP.halfW, z = CLIP.zMax, w = PLATE.line / 2, k = PLATE.corner;
    this.outline = new MeshPart(this.sceneObject, 'FirstLayerOutline', mat, PALETTE.cyan, (g, c) => {
      g.boxMinMax(-x, base, -z - w, x, T, -z + w, c); // -Z side
      g.boxMinMax(-x, base, z - w, x - k, T, z + w, c); // +Z side (stops before red corner)
      g.boxMinMax(-x - w, base, -z, -x + w, T, z, c); // -X side
      g.boxMinMax(x - w, base, -z, x + w, T, z - k, c); // +X side (stops before red corner)
    });
    this.corner = new MeshPart(this.sceneObject, 'LiftingCorner', mat, PALETTE.red, (g, c) => {
      g.boxMinMax(x - k, base, z - w, x + w, T + 0.005, z + w, c);
      g.boxMinMax(x - w, base, z - k, x + w, T + 0.005, z - w, c);
    });
    if (this.hideProxyVisuals) {
      hideForeignVisuals(this.sceneObject, [this.body.visual, this.outline.visual, this.corner.visual]);
    }
    if (!this.material) print('[BuildPlateMesh] WARNING: no material wired; mesh will not render');
  }

  /** Plate-local Y of the top surface (cm). */
  getTopY(): number { return PLATE.thick; }
  /** Plate-local position of the lifting corner (anchor for the fix card). */
  getCornerLocal(): vec3 { return new vec3(CLIP.halfW, PLATE.thick, CLIP.zMax); }

  setCornerColor(color: string | RGBA): void {
    const c = typeof color === 'string' ? namedColor(color) : color;
    if (c) this.corner.setColor(c);
  }
  setOutlineVisible(on: boolean): void {
    this.outline.sceneObject.enabled = on;
    this.corner.sceneObject.enabled = on;
  }
}
