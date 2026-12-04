// The Last Print - DeskProxy: code-authored obvious proxy desk. 120 x 75 x 60 cm.
// Light-grey tabletop 120 wide x 60 deep with a 2.0 cm thick edge (top surface y = 75,
// underside y = 73) on four slim 4 cm square legs. Origin = floor centre, min-Y = 0.
// Symmetric under 180 deg yaw: both long edges (z = +-30) are identical "front" edges.
import { MeshPart, PALETTE, RGBA, hideForeignVisuals, namedColor } from './meshKit';

export const DESK = { width: 120, depth: 60, height: 75, edgeCm: 2.0, leg: 4, legInset: 2 };

@component
export class DeskProxyMesh extends BaseScriptComponent {
  @input
  @hint('Matte material (vertex-colour capable)')
  material: Material;

  @input
  @hint('Disable the proxy GLB RenderMeshVisuals already on this object/children')
  hideProxyVisuals: boolean = true;

  private top: MeshPart;
  private legs: MeshPart;

  onAwake(): void {
    const mat = this.material ?? null;
    const hw = DESK.width / 2, hd = DESK.depth / 2, H = DESK.height, e = DESK.edgeCm;
    this.top = new MeshPart(this.sceneObject, 'DeskTop', mat, PALETTE.warmGrey,
      (g, c) => g.boxMinMax(-hw, H - e, -hd, hw, H, hd, c));
    const lx = hw - DESK.legInset - DESK.leg / 2, lz = hd - DESK.legInset - DESK.leg / 2, r = DESK.leg / 2;
    this.legs = new MeshPart(this.sceneObject, 'DeskLegs', mat, PALETTE.lightGrey, (g, c) => {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        g.boxMinMax(sx * lx - r, 0, sz * lz - r, sx * lx + r, H - e, sz * lz + r, c);
      }
    });
    if (this.hideProxyVisuals) hideForeignVisuals(this.sceneObject, [this.top.visual, this.legs.visual]);
    if (!this.material) print('[DeskProxyMesh] WARNING: no material wired; mesh will not render');
  }

  /** Desk-local Y of the tabletop surface (cm). */
  getTopY(): number { return DESK.height; }
  /** Thickness of the front edge (cm) - the edge the clip hooks over. */
  getEdgeThicknessCm(): number { return DESK.edgeCm; }
  /** Desk-local Z of the +Z long edge face (the side facing the user at identity yaw). */
  getFrontEdgeZ(): number { return DESK.depth / 2; }

  /** Tint the tabletop (e.g. cyan highlight while measuring). */
  setTopColor(color: string | RGBA): void {
    const c = typeof color === 'string' ? namedColor(color) : color;
    if (c) this.top.setColor(c);
  }
  resetTopColor(): void { this.top.setColor(PALETTE.warmGrey); }
}
