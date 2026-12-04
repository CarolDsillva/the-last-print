// The Last Print - PrintedClipProxy: code-authored proxy of the freshly printed clip (v0 geometry)
// with six thin orange print supports, each its own child SceneObject Support1..Support6 placed
// at clipData SUPPORTS s1..s6 (twin-local cm, column stands on the base top and reaches the
// overhang above it). Supports fade out individually; the hook jaw is separately colorable.
import { CLIP_VERSIONS } from '../core/clipData';
import type { Support } from '../core/twin';
import { MeshPart, PALETTE, RGBA, hideForeignVisuals, namedColor } from './meshKit';
import { drawClipBody, drawHookJaw, supportHeightAt, CLIP } from './clipGeometry';

const SUPPORT_HALF = 0.1; // 2 mm square columns
const OPENING_MM = 18.0; // printed proxy is v0

type SupportState = { data: Support; part: MeshPart; fade: number; dir: number; dur: number };

@component
export class PrintedClipMesh extends BaseScriptComponent {
  @input
  @hint('Material for body + supports (vertex-colour capable; blended mode lets supports fade by alpha)')
  material: Material;

  @input
  @hint('Disable the proxy GLB RenderMeshVisuals already on this object/children')
  hideProxyVisuals: boolean = true;

  @input
  @hint('Default support fade duration in seconds')
  fadeSeconds: number = 0.35;

  private body: MeshPart;
  private hook: MeshPart;
  private supports: SupportState[] = [];

  onAwake(): void {
    const mat = this.material ?? null;
    this.body = new MeshPart(this.sceneObject, 'PrintedBody', mat, PALETTE.lightGrey,
      (g, c) => drawClipBody(g, OPENING_MM, c));
    this.hook = new MeshPart(this.sceneObject, 'PrintedHook', mat, PALETTE.lightGrey,
      (g, c) => drawHookJaw(g, OPENING_MM, c));

    const list = CLIP_VERSIONS.v0.supports.slice().sort((a, b) => a.order - b.order);
    list.forEach((s, k) => {
      const h = supportHeightAt(s.pos.x, s.pos.z, OPENING_MM);
      // Column geometry rises from the part origin, so scale-fading shrinks it onto the base.
      const part = new MeshPart(this.sceneObject, `Support${k + 1}`, mat, PALETTE.orange,
        (g, c) => g.boxMinMax(-SUPPORT_HALF, 0, -SUPPORT_HALF, SUPPORT_HALF, h, SUPPORT_HALF, c),
        new vec3(s.pos.x, CLIP.jaw, s.pos.z));
      this.supports.push({ data: s, part, fade: 1, dir: 0, dur: this.fadeSeconds });
    });

    if (this.hideProxyVisuals) {
      const keep = [this.body.visual, this.hook.visual].concat(this.supports.map((s) => s.part.visual));
      hideForeignVisuals(this.sceneObject, keep);
    }
    if (!this.material) print('[PrintedClipMesh] WARNING: no material wired; mesh will not render');
    this.createEvent('UpdateEvent').bind(() => this.tick());
  }

  private find(key: number | string): SupportState | null {
    if (typeof key === 'number') return this.supports[key - 1] ?? null; // 1-based order
    return this.supports.find((s) => s.data.id === key) ?? null;
  }

  /** Fade a support out (key = 1..6 in removal order, or clipData id 's1'..'s6'). */
  fadeOutSupport(key: number | string, seconds?: number): void {
    const s = this.find(key);
    if (!s) return;
    s.dir = -1;
    s.dur = Math.max(0.01, seconds ?? this.fadeSeconds);
  }

  /** Bring a removed support back (Back button). */
  restoreSupport(key: number | string, seconds?: number): void {
    const s = this.find(key);
    if (!s) return;
    s.part.sceneObject.enabled = true;
    s.dir = 1;
    s.dur = Math.max(0.01, seconds ?? this.fadeSeconds);
  }

  /** Instantly show all six supports. */
  resetSupports(): void {
    for (const s of this.supports) {
      s.fade = 1;
      s.dir = 0;
      this.apply(s);
    }
  }

  isSupportVisible(key: number | string): boolean {
    const s = this.find(key);
    return !!s && s.fade > 0;
  }

  /** SceneObject of a support (for anchoring markers / leader lines). */
  getSupportObject(key: number | string): SceneObject | null {
    const s = this.find(key);
    return s ? s.part.sceneObject : null;
  }

  /** Colour the hook jaw: 'red' (fragile) etc., or RGBA. */
  setHookColor(color: string | RGBA): void {
    const c = typeof color === 'string' ? namedColor(color) : color;
    if (c) this.hook.setColor(c);
  }

  resetHookColor(): void {
    this.hook.setColor(PALETTE.lightGrey);
  }

  private tick(): void {
    const dt = getDeltaTime();
    for (const s of this.supports) {
      if (s.dir === 0) continue;
      s.fade = Math.max(0, Math.min(1, s.fade + (s.dir * dt) / s.dur));
      if (s.fade <= 0 || s.fade >= 1) s.dir = 0;
      this.apply(s);
    }
  }

  private apply(s: SupportState): void {
    const k = s.fade;
    s.part.setAlpha(k);
    const sy = Math.max(0.001, k);
    const xz = 0.6 + 0.4 * k;
    s.part.setExtraScale(new vec3(xz, sy, xz));
    s.part.sceneObject.enabled = k > 0;
  }
}
