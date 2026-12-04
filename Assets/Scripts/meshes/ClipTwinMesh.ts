// The Last Print - ClipTwin: code-authored digital twin of the desk-edge cable clip.
// Attach to the placed twin instance (Clip_v0 / Clip_v1 / Clip_v2). Builds two sub-meshes as
// children: "ClipBody" (translucent white) and "HookFaces" (recolorable red / green / white).
// Hook opening is parametric per version from CLIP_VERSIONS (18.0 / 20.0 / 20.3 mm).
// Mounting: hook mouth faces -Z, cable loop faces +Z; origin = base centre, min-Y = 0.
import { CLIP_VERSIONS } from '../core/clipData';
import type { VersionId } from '../core/twin';
import { MeshPart, PALETTE, RGBA, hideForeignVisuals, namedColor } from './meshKit';
import { drawClipBody, drawHookJaw, drawHookFaces, clipHeight, CLIP } from './clipGeometry';

@component
export class ClipTwinMesh extends BaseScriptComponent {
  @input
  @hint('Material for the clip body (vertex-colour capable; use a blended mode for translucency)')
  material: Material;

  @input
  @allowUndefined
  @hint('Optional separate material for the hook faces; falls back to material')
  hookMaterial: Material;

  @input
  @hint("'v0' | 'v1' | 'v2'; empty = infer from SceneObject name Clip_vN, else v0")
  version: string = '';

  @input
  @hint('Disable the proxy GLB RenderMeshVisuals already on this object/children')
  hideProxyVisuals: boolean = true;

  private body: MeshPart;
  private hook: MeshPart;
  private faces: MeshPart;
  private currentVersion: VersionId = 'v0';

  onAwake(): void {
    this.currentVersion = this.resolveVersion();
    const mm = this.getOpeningMm();
    const mat = this.material ?? null;
    this.body = new MeshPart(this.sceneObject, 'ClipBody', mat, PALETTE.twinWhite,
      (g, c) => drawClipBody(g, this.getOpeningMm(), c));
    this.hook = new MeshPart(this.sceneObject, 'ClipHookJaw', mat, PALETTE.twinWhite,
      (g, c) => drawHookJaw(g, this.getOpeningMm(), c));
    this.faces = new MeshPart(this.sceneObject, 'HookFaces', this.hookMaterial ?? mat, PALETTE.white,
      (g, c) => drawHookFaces(g, this.getOpeningMm(), c));
    if (this.hideProxyVisuals) {
      hideForeignVisuals(this.sceneObject, [this.body.visual, this.hook.visual, this.faces.visual]);
    }
    if (!this.material) print('[ClipTwinMesh] WARNING: no material wired; mesh will not render');
    print(`[ClipTwinMesh] ${this.sceneObject.name} built ${this.currentVersion} opening ${mm} mm`);
  }

  private resolveVersion(): VersionId {
    const v = (this.version || '').trim();
    if (v === 'v0' || v === 'v1' || v === 'v2') return v;
    // Infer from this object's name or an ancestor's (wrapper Clip_vN or prefab child under it).
    let so: SceneObject | null = this.sceneObject;
    while (so) {
      const m = /v([012])\s*$/.exec(so.name);
      if (m) return ('v' + m[1]) as VersionId;
      so = so.getParent();
    }
    return 'v0';
  }

  getVersion(): VersionId {
    return this.currentVersion;
  }

  /** Hook opening in mm for the current version (from clipData interfaces). */
  getOpeningMm(): number {
    const iface = CLIP_VERSIONS[this.currentVersion].interfaces.find((i) => i.id === 'hook-opening');
    return iface ? iface.nominalMm : 18.0;
  }

  /** Total clip height in cm for the current version (gap + two 0.5 cm jaws). */
  getHeightCm(): number {
    return clipHeight(this.getOpeningMm());
  }

  /** Z (twin-local cm) of the spine inner face, i.e. where the desk front face sits when mounted. */
  getMountFaceZ(): number {
    return CLIP.spineZ0;
  }

  /** Rebuild geometry for another version (opening 18.0 / 20.0 / 20.3 mm). */
  setVersion(v: VersionId): void {
    this.currentVersion = v;
    this.body.rebuild();
    this.hook.rebuild();
    this.faces.rebuild();
  }

  /** Recolor the hook inner faces: 'red' | 'green' | 'white' or an RGBA tuple (0..1). */
  setHookColor(color: string | RGBA): void {
    const c = typeof color === 'string' ? namedColor(color) : color;
    if (c) this.faces.setColor(c);
  }

  /** Recolor the whole hook jaw too (e.g. fragile highlight). */
  setHookJawColor(color: string | RGBA): void {
    const c = typeof color === 'string' ? namedColor(color) : color;
    if (c) this.hook.setColor(c);
  }

  resetColors(): void {
    this.faces.setColor(PALETTE.white);
    this.hook.setColor(PALETTE.twinWhite);
  }

  /** Overall opacity multiplier for body + hook + faces. */
  setOpacity(a: number): void {
    this.body.setAlpha(a);
    this.hook.setAlpha(a);
    this.faces.setAlpha(a);
  }
}
