// LastPrintMeasureController - on the authored WallPanel SceneObject (the "real spot" stand-in).
// Owns: the wall-panel geometry, its pinch target (box collider + IK Interactable, created in that
//   order so IK registers the collider), the two-pinch measurement, measure dots + lines, and the
//   list of pinned measurements. Snaps a pinch onto the spot's inner edges when it lands close.
// @inputs: gapMm, panel size, snap radius, dot size, colours, debugCollider.
// Must not: compute fit verdicts or show text (LastPrintMain + LastPrintMeasureUI do that).
import Event, { PublicApi } from 'InteractionKit.lspkg/Utils/Event';
import { Interactable } from 'InteractionKit.lspkg/Components/Interaction/Interactable/Interactable';
import { InteractorEvent } from 'InteractionKit.lspkg/Core/Interactor/InteractorEvent';
import { MeshPart, RGBA } from './meshes/meshKit';
import {
  PanelLayout, drawPanelBoard, drawPanelShelf, drawPanelEdgeMarks, drawDot, drawUnitLine,
} from './meshes/panelMeshes';
import { snapToEdge, levelWith, EdgeLine } from './core/measure';
import { measureGapMm } from './core/fit';
import type { Vec3 } from './core/vec';

const LOG = '[LastPrint] measure:';

export type Measurement = { index: number; a: vec3; b: vec3; gapMm: number; midpoint: vec3 };

type Pinned = { m: Measurement; dotA: MeshPart; dotB: MeshPart; line: MeshPart; root: SceneObject };

const v3 = (p: vec3): Vec3 => ({ x: p.x, y: p.y, z: p.z });

@component
export class LastPrintMeasureController extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">Wall panel – stand-in for the real spot</span>')
  @ui.separator
  @ui.group_start('Spot')
  @input
  @hint('Width of the shelf gap between the two uprights, in mm (the spot being checked)')
  @widget(new SliderWidget(20, 300, 0.5))
  gapMm: number = 25.0;

  @input
  @hint('Panel width (cm)')
  @widget(new SliderWidget(20, 80, 1))
  panelWidthCm: number = 50;

  @input
  @hint('Panel height (cm)')
  @widget(new SliderWidget(20, 60, 1))
  panelHeightCm: number = 40;

  @input
  @hint('Snap a pinch onto a spot edge when it lands within this distance (cm). 0 = off')
  @widget(new SliderWidget(0, 4, 0.1))
  snapRadiusCm: number = 1.5;

  @input
  @hint('Prefix for the pinch-target names (keeps them unique when there is more than one wall panel)')
  namePrefix: string = '';
  @ui.group_end

  @ui.separator
  @ui.group_start('Look')
  @input('vec4', '{1, 1, 1, 0.18}')
  @hint('Panel board colour (light, low opacity on the additive display)')
  @widget(new ColorWidget())
  panelColor: vec4 = new vec4(1, 1, 1, 0.18);

  @input('vec4', '{0.92, 0.93, 0.95, 0.55}')
  @hint('Shelf and uprights colour')
  @widget(new ColorWidget())
  shelfColor: vec4 = new vec4(0.92, 0.93, 0.95, 0.55);

  @input('vec4', '{0.45, 0.9, 1, 1}')
  @hint('Measure dots, line and spot-edge marks')
  @widget(new ColorWidget())
  measureColor: vec4 = new vec4(0.45, 0.9, 1, 1);

  @input
  @hint('Measure dot diameter (cm)')
  @widget(new SliderWidget(0.5, 3, 0.1))
  dotDiameterCm: number = 1.5;

  @input
  @hint('Most measurements kept pinned at once')
  @widget(new SliderWidget(1, 10, 1))
  maxPinned: number = 6;
  @ui.group_end

  @ui.separator
  @ui.group_start('Debug')
  @input
  @hint('Draw the pinch-target collider')
  debugCollider: boolean = false;
  @ui.group_end

  private readonly pinsChangedEvent = new Event<number>();
  /** Pins of the measurement in progress (0 or 1). */
  readonly onPinsChanged: PublicApi<number> = this.pinsChangedEvent.publicApi();
  private readonly measuredEvent = new Event<Measurement>();
  readonly onMeasured: PublicApi<Measurement> = this.measuredEvent.publicApi();
  private readonly clearedEvent = new Event<void>();
  readonly onCleared: PublicApi<void> = this.clearedEvent.publicApi();

  private material: Material | null = null;
  private layout!: PanelLayout;
  private target!: SceneObject;
  private interactable: Interactable | null = null;
  private pending: { pos: vec3; dot: MeshPart; root: SceneObject } | null = null;
  private pinned: Pinned[] = [];
  private counter = 0;

  onAwake(): void {
    this.material = requireAsset('../Materials/MeshKitMat.mat') as Material;
    const h = this.gapMm / 10;
    this.layout = {
      widthCm: this.panelWidthCm, heightCm: this.panelHeightCm, gapCm: h,
      shelfTopY: -6, uprightHeightCm: 8, uprightWidthCm: 1.2, depthCm: 1.5,
    };
    this.buildPanel();
    this.buildTarget();
  }

  // ---------- public API ----------

  /** Pins of the measurement in progress. */
  pendingPins(): number {
    return this.pending ? 1 : 0;
  }

  measurements(): Measurement[] {
    return this.pinned.map(p => p.m);
  }

  interactableObject(): SceneObject {
    return this.target;
  }

  /** World positions of the spot's inner edges at mid-height (for tests and the demo). */
  spotEdgesWorld(): { left: vec3; right: vec3 } {
    const t = this.getTransform().getWorldTransform();
    const y = this.layout.shelfTopY + this.layout.uprightHeightCm / 2;
    const z = this.layout.depthCm;
    const half = this.layout.gapCm / 2;
    return { left: t.multiplyPoint(new vec3(-half, y, z)), right: t.multiplyPoint(new vec3(half, y, z)) };
  }

  /** World point on the spot's floor (top of the small shelf), centred, at the wall board's face. */
  spotFloorWorld(): vec3 {
    return this.getTransform().getWorldTransform().multiplyPoint(new vec3(0, this.layout.shelfTopY, 0));
  }

  /** Places a measure point at a world position (what a pinch on the panel does). */
  placePoint(world: vec3): void {
    const p = this.snap(world, this.pending ? this.pending.pos : null);
    if (!this.pending) {
      const root = this.makeRoot('Measure ' + (this.counter + 1));
      const dot = this.makeDot(root, p);
      this.pending = { pos: p, dot, root };
      print(`${LOG} point 1 at (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`);
      this.pinsChangedEvent.invoke(1);
      return;
    }
    const a = this.pending.pos;
    const root = this.pending.root;
    const dotA = this.pending.dot;
    this.pending = null;
    const dotB = this.makeDot(root, p);
    const line = this.makeLine(root, a, p);
    this.counter++;
    const m: Measurement = {
      index: this.counter, a, b: p, gapMm: measureGapMm(v3(a), v3(p)), midpoint: a.add(p).uniformScale(0.5),
    };
    this.pinned.push({ m, dotA, dotB, line, root });
    while (this.pinned.length > Math.max(1, this.maxPinned)) {
      const old = this.pinned.shift();
      if (old) old.root.destroy();
    }
    print(`${LOG} point 2 at (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}) gap=${m.gapMm.toFixed(1)} mm`);
    this.pinsChangedEvent.invoke(0);
    this.measuredEvent.invoke(m);
  }

  clear(): void {
    for (const p of this.pinned) p.root.destroy();
    this.pinned = [];
    if (this.pending) this.pending.root.destroy();
    this.pending = null;
    print(`${LOG} cleared`);
    this.pinsChangedEvent.invoke(0);
    this.clearedEvent.invoke();
  }

  // ---------- internals ----------

  private buildPanel(): void {
    const so = this.getSceneObject();
    const L = this.layout;
    const rgba = (c: vec4): RGBA => [c.r, c.g, c.b, 1];
    const board = new MeshPart(so, 'PanelBoard', this.material, rgba(this.panelColor), drawPanelBoard(L));
    board.setAlpha(this.panelColor.a);
    const shelf = new MeshPart(so, 'PanelShelf', this.material, rgba(this.shelfColor), drawPanelShelf(L));
    shelf.setAlpha(this.shelfColor.a);
    new MeshPart(so, 'SpotEdges', this.material, rgba(this.measureColor), drawPanelEdgeMarks(L));
  }

  private buildTarget(): void {
    const L = this.layout;
    const half = L.gapCm / 2;
    const ey = L.shelfTopY + L.uprightHeightCm / 2;
    // The whole panel is the pinch target. Each spot edge (inner face of an upright) is also its
    // own, slightly raised target so a pinch aimed at an edge lands on it.
    this.target = this.makeTarget(this.namePrefix + 'WallPanelTarget', new vec3(0, 0, (L.depthCm - 0.4) / 2),
      new vec3(L.widthCm, L.heightCm, L.depthCm + 0.4));
    this.edgeTargets = [
      // in front of the panel collider (no overlap), so IK targets the edge itself
      this.makeTarget(this.namePrefix + 'SpotEdgeLeft', new vec3(-half - 0.3, ey, L.depthCm + 0.9),
        new vec3(1.8, L.uprightHeightCm, 1.6)),
      this.makeTarget(this.namePrefix + 'SpotEdgeRight', new vec3(half + 0.3, ey, L.depthCm + 0.9),
        new vec3(1.8, L.uprightHeightCm, 1.6)),
    ];
    print(`${LOG} panel target ready ${L.widthCm}x${L.heightCm} cm, gap ${this.gapMm.toFixed(1)} mm, ` +
      `colliders=${this.interactable ? this.interactable.colliders.length : 0}`);
  }

  private edgeTargets: SceneObject[] = [];

  /** Collider first, Interactable second: IK resolves colliders when the Interactable registers. */
  private makeTarget(name: string, localPos: vec3, size: vec3): SceneObject {
    const so = global.scene.createSceneObject(name);
    so.setParent(this.getSceneObject());
    const t = so.getTransform();
    t.setLocalPosition(localPos);
    t.setLocalRotation(quat.quatIdentity());
    t.setLocalScale(vec3.one());
    const col = so.createComponent('Physics.ColliderComponent') as ColliderComponent;
    const box = Shape.createBoxShape();
    box.size = size;
    col.shape = box;
    col.fitVisual = false;
    col.debugDrawEnabled = this.debugCollider;
    const it = so.createComponent(Interactable.getTypeName()) as Interactable;
    it.onTriggerStart.add((e: InteractorEvent) => this.onPinch(e));
    if (name === this.namePrefix + 'WallPanelTarget') this.interactable = it;
    return so;
  }

  private onPinch(e: InteractorEvent): void {
    const it = e && e.interactor;
    const hit = it ? (it.targetHitInfo && it.targetHitInfo.hit ? it.targetHitInfo.hit.position : it.planecastPoint) : null;
    print(`${LOG} onTriggerStart interactor=${it ? it.inputType : 'none'} hit=${hit ? hit.toString() : 'none'}`);
    if (!hit) return;
    this.placePoint(hit);
  }

  private snap(world: vec3, first: vec3 | null): vec3 {
    const t = this.getTransform();
    const inv = t.getInvertedWorldTransform();
    const L = this.layout;
    const local = inv.multiplyPoint(world);
    let p: Vec3 = { x: local.x, y: local.y, z: L.depthCm + 0.1 };
    if (this.snapRadiusCm > 0) {
      const half = L.gapCm / 2;
      const edges: EdgeLine[] = [
        { x: -half, yMin: L.shelfTopY, yMax: L.shelfTopY + L.uprightHeightCm },
        { x: half, yMin: L.shelfTopY, yMax: L.shelfTopY + L.uprightHeightCm },
      ];
      p = snapToEdge(p, edges, this.snapRadiusCm).p;
      if (first) {
        const fl = inv.multiplyPoint(first);
        p = levelWith({ x: fl.x, y: fl.y, z: fl.z }, p, this.snapRadiusCm);
      }
    }
    return t.getWorldTransform().multiplyPoint(new vec3(p.x, p.y, p.z));
  }

  private makeRoot(name: string): SceneObject {
    const r = global.scene.createSceneObject(name);
    r.setParent(this.getSceneObject());
    return r;
  }

  private makeDot(parent: SceneObject, world: vec3): MeshPart {
    const c = this.measureColor;
    const dot = new MeshPart(parent, 'Dot', this.material, [c.r, c.g, c.b, 1], drawDot(this.dotDiameterCm));
    dot.sceneObject.getTransform().setWorldPosition(world);
    return dot;
  }

  private makeLine(parent: SceneObject, a: vec3, b: vec3): MeshPart {
    const c = this.measureColor;
    const line = new MeshPart(parent, 'Line', this.material, [c.r, c.g, c.b, 1], drawUnitLine(0.25));
    const t = line.sceneObject.getTransform();
    const d = b.sub(a);
    const len = Math.max(0.01, d.length);
    t.setWorldPosition(a);
    t.setWorldRotation(quat.rotationFromTo(vec3.right(), d.normalize()));
    line.setExtraScale(new vec3(len, 1, 1));
    return line;
  }
}
