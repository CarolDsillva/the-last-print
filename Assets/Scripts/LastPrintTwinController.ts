// The Last Print - LastPrintTwinController (on SceneObject TwinRoot).
// Owns: which twin version (Clip_v0/Clip_v1/Clip_v2) is visible, the twin opacity, the hook
// highlight colour (by HookState), and whether the twin can be grabbed (translate-only).
// @inputs: clipV0/clipV1/clipV2 (SceneObject), manipulation (InteractableManipulation, optional),
//   twinOpacity (number), hookTightColor/hookFitsColor/hookLooseColor/hookNeutralColor (vec4),
//   allowGrabOutsidePreview (boolean).
// Must not: import ClipTwinMesh (duck-typed only), decide fit verdicts, touch UI, or call any
// other component from onAwake (cross-component work happens in OnStart / lazy init).
import { InteractableManipulation } from 'InteractionKit.lspkg/Components/Interaction/InteractableManipulation/InteractableManipulation';
import { type VersionId } from './core/twin';
import { LP_LOG, LP_NAMES, clipName } from './LastPrintSceneContracts';
import { type HookState } from './LastPrintStageRules';

type RGBA = [number, number, number, number];

@component
export class LastPrintTwinController extends BaseScriptComponent {
  @input
  @hint('Clip_v0 twin instance')
  clipV0: SceneObject;

  @input
  @hint('Clip_v1 twin instance')
  clipV1: SceneObject;

  @input
  @hint('Clip_v2 twin instance')
  clipV2: SceneObject;

  @input
  @allowUndefined
  @hint('Translate-only manipulation on TwinRoot')
  manipulation: InteractableManipulation;

  @input
  @widget(new SliderWidget(0, 1, 0.01))
  twinOpacity: number = 0.5;

  @input
  @widget(new ColorWidget())
  hookTightColor: vec4 = new vec4(1, 0.27, 0.25, 1);

  @input
  @widget(new ColorWidget())
  hookFitsColor: vec4 = new vec4(0.45, 1, 0.7, 1);

  @input
  @widget(new ColorWidget())
  hookLooseColor: vec4 = new vec4(1, 0.75, 0.25, 1);

  @input
  @widget(new ColorWidget())
  hookNeutralColor: vec4 = new vec4(1, 1, 1, 1);

  @input
  allowGrabOutsidePreview: boolean = false;

  private version: VersionId = 'v0';
  private hookState: HookState = 'neutral';
  private grabRequested = false;
  private started = false;
  /** Cloned fallback hook materials, keyed by version (GLB clips only). */
  private fallbackMats: { [v: string]: Material | null } = {};

  onAwake(): void {
    if (isNull(this.clipV0) || isNull(this.clipV1) || isNull(this.clipV2)) {
      print(`${LP_LOG} TwinController: clipV0/clipV1/clipV2 must all be assigned`);
    }
    this.createEvent('OnStartEvent').bind(() => this.ensureStarted());
  }

  // ---------- public API (LastPrintMain) ----------

  setVersion(v: VersionId): void {
    this.ensureStarted();
    this.applyVersion(v);
  }

  getVersion(): VersionId {
    return this.version;
  }

  setHookState(s: HookState): void {
    this.ensureStarted();
    this.hookState = s;
    this.applyHook(this.version);
    print(`${LP_LOG} hook=${s}`);
  }

  getHookState(): HookState {
    return this.hookState;
  }

  setGrabEnabled(on: boolean): void {
    this.grabRequested = on;
    this.ensureStarted();
    this.applyGrab();
  }

  isGrabEnabled(): boolean {
    if (this.manipulation === undefined || isNull(this.manipulation)) return false;
    return this.manipulation.enabled;
  }

  // ---------- internals ----------

  /** Lazy init: safe to call from any public method before our own OnStart fired. */
  private ensureStarted(): void {
    if (this.started) return;
    this.started = true;
    if (this.manipulation !== undefined && !isNull(this.manipulation)) {
      this.manipulation.setCanTranslate(true);
      this.manipulation.setCanRotate(false);
      this.manipulation.setCanScale(false);
    }
    this.applyGrab();
    this.applyVersion(this.version);
  }

  private applyGrab(): void {
    if (this.manipulation === undefined || isNull(this.manipulation)) return;
    this.manipulation.enabled = this.grabRequested || this.allowGrabOutsidePreview;
  }

  private clipFor(v: VersionId): SceneObject | null {
    const o = v === 'v0' ? this.clipV0 : v === 'v1' ? this.clipV1 : this.clipV2;
    return o && !isNull(o) ? o : null;
  }

  private applyVersion(v: VersionId): void {
    this.version = v;
    const all: VersionId[] = ['v0', 'v1', 'v2'];
    for (const id of all) {
      const o = this.clipFor(id);
      if (o) o.enabled = id === v;
    }
    const active = this.clipFor(v);
    if (!active) {
      print(`${LP_LOG} TwinController: no SceneObject for ${clipName(v)}`);
      return;
    }
    const sc = this.findTwinScript(active);
    if (sc && typeof sc.setOpacity === 'function') sc.setOpacity(this.twinOpacity);
    this.applyHook(v);
  }

  private colorFor(s: HookState): vec4 {
    switch (s) {
      case 'tight':
      case 'fragile':
        return this.hookTightColor;
      case 'fits':
        return this.hookFitsColor;
      case 'loose':
        return this.hookLooseColor;
      default:
        return this.hookNeutralColor;
    }
  }

  private applyHook(v: VersionId): void {
    const obj = this.clipFor(v);
    if (!obj) return;
    const c = this.colorFor(this.hookState);
    const sc = this.findTwinScript(obj);
    if (sc) {
      const rgba: RGBA = [c.r, c.g, c.b, c.a];
      sc.setHookColor(rgba);
      return;
    }
    const mat = this.fallbackMaterial(v, obj);
    if (mat) mat.mainPass.baseColor = new vec4(c.r, c.g, c.b, c.a);
  }

  /** Duck-typed ClipTwinMesh lookup: first ScriptComponent exposing setHookColor. */
  private findTwinScript(obj: SceneObject): any | null {
    const comps = obj.getComponents('Component.ScriptComponent');
    for (let i = 0; i < comps.length; i++) {
      const sc = comps[i] as any;
      if (sc && typeof sc.setHookColor === 'function') return sc;
    }
    return null;
  }

  /** GLB fallback: descendant 'HookFaces' or HookRegion with a RenderMeshVisual; clone its material once. */
  private fallbackMaterial(v: VersionId, root: SceneObject): Material | null {
    if (v in this.fallbackMats) return this.fallbackMats[v];
    let found: Material | null = null;
    const target = this.findDescendant(root, 'HookFaces') || this.findDescendant(root, LP_NAMES.hookRegion);
    if (target) {
      const rmv = target.getComponent('Component.RenderMeshVisual');
      if (rmv && !isNull(rmv) && rmv.mainMaterial && !isNull(rmv.mainMaterial)) {
        found = rmv.mainMaterial.clone();
        rmv.mainMaterial = found;
      }
    }
    if (!found) print(`${LP_LOG} TwinController: no hook material on ${clipName(v)}`);
    this.fallbackMats[v] = found;
    return found;
  }

  private findDescendant(obj: SceneObject, name: string): SceneObject | null {
    const n = obj.getChildrenCount();
    for (let i = 0; i < n; i++) {
      const ch = obj.getChild(i);
      if (ch.name === name) return ch;
      const deep = this.findDescendant(ch, name);
      if (deep) return deep;
    }
    return null;
  }
}
