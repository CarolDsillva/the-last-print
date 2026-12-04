// The Last Print - LastPrintSupportsController.
// Owns: the guided support-removal sequence on TwinRoot/PrintedClipProxy (SupportSequence state,
//   fading/restoring support parts, hook tint, pushing marker state to the markers UI, and the
//   onSequenceChanged event).
// @inputs: markersUI (LastPrintSupportMarkersUI), fadeMs (number), supportColor (vec4), hookColor (vec4).
// Must not: subscribe to markersUI.onMarkerPinched (LastPrintMain routes that), import PrintedClipMesh,
//   or touch other ScriptComponents from onAwake.
import Event, { PublicApi } from 'InteractionKit.lspkg/Utils/Event';
import { SupportSequence } from './core/supports';
import { getTwin, type VersionId, type Support } from './core/twin';
import { LP_LOG, supportName } from './LastPrintSceneContracts';
import { LastPrintSupportMarkersUI } from './LastPrintSupportMarkersUI';

export type SupportSequenceChange = {
  action: 'begin' | 'next' | 'back' | 'reset';
  currentId: string | null;
  removed: string[];
  done: boolean;
};

/** Duck-typed surface of the mesh step's PrintedClipMesh script. */
type ClipMeshApi = {
  fadeOutSupport(key: number | string, seconds?: number): void;
  restoreSupport(key: number | string, seconds?: number): void;
  resetSupports(): void;
  setHookColor(color: string | [number, number, number, number]): void;
  resetHookColor(): void;
};

@component
export class LastPrintSupportsController extends BaseScriptComponent {
  @input
  @hint('Support marker UI (numbered pins + summary) driven by this controller')
  markersUI: LastPrintSupportMarkersUI;

  @input
  @widget(new SliderWidget(50, 300, 10))
  @hint('Support fade-out duration in milliseconds')
  fadeMs: number = 250;

  @input
  @widget(new ColorWidget())
  @hint('Tint for support parts (GLB fallback only)')
  supportColor: vec4 = new vec4(1, 0.55, 0.15, 1);

  @input
  @widget(new ColorWidget())
  @hint('Fragile hook highlight colour')
  hookColor: vec4 = new vec4(1, 0.27, 0.25, 1);

  private onSequenceChangedEvent = new Event<SupportSequenceChange>();
  readonly onSequenceChanged: PublicApi<SupportSequenceChange> = this.onSequenceChangedEvent.publicApi();

  private supports: Support[] = [];
  private seq: SupportSequence<Support> | null = null;
  private clipMesh: ClipMeshApi | null = null;
  private clipMeshResolved = false;
  private tintedSupports: { [name: string]: boolean } = {};

  onAwake(): void {
    if (isNull(this.markersUI)) {
      print(`${LP_LOG} LastPrintSupportsController: markersUI not wired; marker UI updates disabled`);
    }
    if (!(this.fadeMs > 0)) this.fadeMs = 250;
    this.createEvent('OnStartEvent').bind(() => this.onStart());
  }

  private onStart(): void {
    this.resolveClipMesh();
  }

  // ---------------------------------------------------------------- public API

  begin(v: VersionId): void {
    this.supports = [...getTwin(v).supports].sort((a, b) => a.order - b.order);
    this.seq = new SupportSequence(this.supports, 'hook');
    this.restoreAllInstant();
    this.applyHookColor();
    if (!isNull(this.markersUI)) {
      this.markersUI.setMarkers(
        this.supports.map((s) => ({
          id: s.id,
          number: s.order,
          reason: s.reason,
          supportLocal: new vec3(s.pos.x, s.pos.y, s.pos.z),
        })),
      );
    }
    this.push();
    this.emit('begin');
  }

  next(): void {
    if (!this.seq || this.seq.isDone()) return;
    const cur = this.seq.current();
    if (cur) this.fadeOut(cur);
    this.seq.next();
    this.push();
    this.emit('next');
  }

  back(): void {
    if (!this.seq || this.seq.removed().length === 0) return;
    const restored = this.seq.back();
    if (restored) this.restore(restored);
    this.push();
    this.emit('back');
  }

  reset(): void {
    this.restoreAllInstant();
    if (this.supports.length > 0) {
      this.seq = new SupportSequence(this.supports, 'hook');
    }
    if (!isNull(this.markersUI)) {
      this.markersUI.setCurrent(this.getCurrentId());
      this.markersUI.setRemoved([]);
      this.markersUI.hideSummary();
    }
    this.logState();
    this.emit('reset');
  }

  setProxyVisible(on: boolean): void {
    this.getSceneObject().enabled = on;
  }

  isDone(): boolean {
    return this.seq ? this.seq.isDone() : false;
  }

  getCurrentId(): string | null {
    const cur = this.seq ? this.seq.current() : null;
    return cur ? cur.id : null;
  }

  getRemovedIds(): string[] {
    return this.seq ? this.seq.removed() : [];
  }

  getSummary(): string {
    return this.seq ? this.seq.summary() : '';
  }

  // ---------------------------------------------------------------- internals

  private emit(action: SupportSequenceChange['action']): void {
    this.onSequenceChangedEvent.invoke({
      action,
      currentId: this.getCurrentId(),
      removed: this.getRemovedIds(),
      done: this.isDone(),
    });
  }

  private push(): void {
    if (!isNull(this.markersUI) && this.seq) {
      this.markersUI.setCurrent(this.getCurrentId());
      this.markersUI.setRemoved(this.seq.removed());
      if (this.seq.isDone()) this.markersUI.showSummary(this.seq.summary());
      else this.markersUI.hideSummary();
    }
    this.logState();
  }

  private logState(): void {
    const id = this.getCurrentId();
    print(`${LP_LOG} supports current=${id ?? 'none'} removed=${this.getRemovedIds().length}`);
  }

  private resolveClipMesh(): ClipMeshApi | null {
    if (this.clipMeshResolved) return this.clipMesh;
    this.clipMeshResolved = true;
    const comps = this.getSceneObject().getComponents('Component.ScriptComponent') as ScriptComponent[];
    for (const c of comps) {
      const anyC = c as any;
      if (anyC && typeof anyC.fadeOutSupport === 'function') {
        this.clipMesh = anyC as ClipMeshApi;
        break;
      }
    }
    if (!this.clipMesh) {
      print(`${LP_LOG} LastPrintSupportsController: no PrintedClipMesh on proxy; using Support<n> fallback`);
    }
    return this.clipMesh;
  }

  private fadeOut(s: Support): void {
    const mesh = this.resolveClipMesh();
    if (mesh) {
      mesh.fadeOutSupport(s.order, this.fadeMs / 1000);
      return;
    }
    const obj = this.findDescendant(this.getSceneObject(), supportName(s.order));
    if (obj) obj.enabled = false;
  }

  private restore(s: Support): void {
    const mesh = this.resolveClipMesh();
    if (mesh) {
      mesh.restoreSupport(s.order, this.fadeMs / 1000);
      return;
    }
    this.fallbackShowSupport(s.order);
  }

  private restoreAllInstant(): void {
    const mesh = this.resolveClipMesh();
    if (mesh) {
      mesh.resetSupports();
      return;
    }
    for (const s of this.supports) this.fallbackShowSupport(s.order);
  }

  private fallbackShowSupport(order: number): void {
    const name = supportName(order);
    const obj = this.findDescendant(this.getSceneObject(), name);
    if (!obj) return;
    obj.enabled = true;
    if (!this.tintedSupports[name]) {
      this.tintedSupports[name] = true;
      this.tintObject(obj, this.supportColor);
    }
  }

  private applyHookColor(): void {
    const mesh = this.resolveClipMesh();
    const c = this.hookColor;
    if (mesh) {
      mesh.setHookColor([c.x, c.y, c.z, c.w]);
      return;
    }
    const root = this.getSceneObject();
    const hook = this.findDescendant(root, 'HookRegion') ?? this.findDescendant(root, 'PrintedHook');
    if (hook) this.tintObject(hook, c);
  }

  private tintObject(obj: SceneObject, color: vec4): void {
    const rmv = obj.getComponent('Component.RenderMeshVisual') as RenderMeshVisual;
    if (isNull(rmv) || isNull(rmv.mainMaterial)) return;
    const mat = rmv.mainMaterial.clone();
    mat.mainPass.baseColor = color;
    rmv.mainMaterial = mat;
  }

  private findDescendant(root: SceneObject, name: string): SceneObject | null {
    const n = root.getChildrenCount();
    for (let i = 0; i < n; i++) {
      const child = root.getChild(i);
      if (child.name === name) return child;
      const found = this.findDescendant(child, name);
      if (found) return found;
    }
    return null;
  }
}
