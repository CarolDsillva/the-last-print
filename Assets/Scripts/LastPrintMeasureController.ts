// LastPrintMeasureController — on SceneObject MeasureRoot (world origin, identity).
// Owns: the two-pinch desk-edge gap measurement. Pinches on DeskEdgeMeasureTarget place
//   MeasurePointA then MeasurePointB (snapped to the desk edge lines), emit the gap in mm,
//   and a 3rd pinch clears and restarts as point A. Drives the optional MeasureLine.
// @inputs: edgeTarget, pointA, pointB, line (optional), snapToEdgeLines, edgeTopY,
//   edgeThicknessCm, pointZ, pointColor, lineWidthCm.
// Must not: decide fit verdicts, show readout UI, or call any Last Print sibling script.
//   onAwake touches nothing outside this component; the Interactable hookup and the
//   duck-typed line script lookup happen in OnStart (or lazily from a public call).

import Event, { PublicApi } from 'InteractionKit.lspkg/Utils/Event';
import { Interactable } from 'InteractionKit.lspkg/Components/Interaction/Interactable/Interactable';
import { InteractorEvent } from 'InteractionKit.lspkg/Core/Interactor/InteractorEvent';
import { measureGapMm } from './core/fit';
import { LP_LOG, GAP_READOUT_OFFSET_CM } from './LastPrintSceneContracts';

type LineScript = {
  setPoints: (a: SceneObject, b: SceneObject) => void;
  setVisible: (on: boolean) => void;
  thickness?: number;
};

@component
export class LastPrintMeasureController extends BaseScriptComponent {
  @input
  @hint('DeskEdgeMeasureTarget — collider that receives measure pinches')
  edgeTarget: SceneObject;

  @input
  @hint('MeasurePointA (starts disabled)')
  pointA: SceneObject;

  @input
  @hint('MeasurePointB (starts disabled)')
  pointB: SceneObject;

  @input
  @allowUndefined
  @hint('MeasureLine (optional; may carry MeasureLineMesh)')
  line: SceneObject;

  @input
  @hint('Snap points to the desk edge top/bottom lines')
  snapToEdgeLines: boolean = true;

  @input
  @hint('World Y of the desk top edge line (cm)')
  edgeTopY: number = -16;

  @input
  @hint('Desk edge thickness (cm); bottom line = edgeTopY - this')
  edgeThicknessCm: number = 2.0;

  @input
  @hint('World Z for snapped measure points (cm)')
  pointZ: number = -44.6;

  @input
  @widget(new ColorWidget())
  @hint('Tint for the measure point meshes')
  pointColor: vec4 = new vec4(0.45, 0.95, 1, 1);

  @input
  @hint('Measure line thickness (cm)')
  lineWidthCm: number = 0.15;

  private onPointPlacedEvent = new Event<{ index: number; worldPos: vec3 }>();
  readonly onPointPlaced: PublicApi<{ index: number; worldPos: vec3 }> = this.onPointPlacedEvent.publicApi();

  private onGapMeasuredEvent = new Event<{ gapMm: number; midpoint: vec3; readoutPos: vec3 }>();
  readonly onGapMeasured: PublicApi<{ gapMm: number; midpoint: vec3; readoutPos: vec3 }> =
    this.onGapMeasuredEvent.publicApi();

  private onClearedEvent = new Event<void>();
  readonly onCleared: PublicApi<void> = this.onClearedEvent.publicApi();

  private active = false;
  private started = false;
  private count = 0;
  private posA: vec3 | null = null;
  private lastGapMm: number | null = null;
  private lineScript: LineScript | null = null;
  private interactable: Interactable | null = null;

  onAwake(): void {
    if (!this.edgeTarget || isNull(this.edgeTarget)) {
      print(`${LP_LOG} measure: edgeTarget input missing`);
    }
    if (!this.pointA || isNull(this.pointA) || !this.pointB || isNull(this.pointB)) {
      print(`${LP_LOG} measure: pointA/pointB input missing`);
    }
    this.createEvent('OnStartEvent').bind(() => this.ensureStarted());
  }

  // ---------- public API ----------

  setActive(on: boolean): void {
    this.ensureStarted();
    this.active = on;
    if (!on) this.clear();
  }

  isActive(): boolean {
    return this.active;
  }

  placePoint(worldPos: vec3): void {
    this.ensureStarted();
    if (this.count >= 2) this.clear();

    let p = worldPos;
    if (this.snapToEdgeLines) {
      const top = this.edgeTopY;
      const bottom = this.edgeTopY - this.edgeThicknessCm;
      const y = Math.abs(worldPos.y - top) <= Math.abs(worldPos.y - bottom) ? top : bottom;
      const x = this.count === 1 && this.posA ? this.posA.x : worldPos.x;
      p = new vec3(x, y, this.pointZ);
    }

    const index = this.count + 1;
    const obj = index === 1 ? this.pointA : this.pointB;
    if (obj && !isNull(obj)) {
      obj.getTransform().setWorldPosition(p);
      obj.enabled = true;
    }
    this.count = index;
    print(`${LP_LOG} measure point=${index} pos=(${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)})`);
    this.onPointPlacedEvent.invoke({ index, worldPos: p });

    if (index === 1) {
      this.posA = p;
      return;
    }

    const a = this.posA ?? p;
    const gapMm = measureGapMm({ x: a.x, y: a.y, z: a.z }, { x: p.x, y: p.y, z: p.z });
    this.lastGapMm = gapMm;
    this.showLine(true);
    const midpoint = a.add(p).uniformScale(0.5);
    const readoutPos = midpoint.add(
      new vec3(GAP_READOUT_OFFSET_CM.x, GAP_READOUT_OFFSET_CM.y, GAP_READOUT_OFFSET_CM.z),
    );
    print(`${LP_LOG} gap=${gapMm}`);
    this.onGapMeasuredEvent.invoke({ gapMm, midpoint, readoutPos });
  }

  measureAt(a: vec3, b: vec3): void {
    this.clear();
    this.placePoint(a);
    this.placePoint(b);
  }

  clear(): void {
    this.ensureStarted();
    if (this.pointA && !isNull(this.pointA)) this.pointA.enabled = false;
    if (this.pointB && !isNull(this.pointB)) this.pointB.enabled = false;
    this.showLine(false);
    this.count = 0;
    this.posA = null;
    this.onClearedEvent.invoke();
  }

  getLastGapMm(): number | null {
    return this.lastGapMm;
  }

  getPointCount(): number {
    return this.count;
  }

  // ---------- internals ----------

  private ensureStarted(): void {
    if (this.started) return;
    this.started = true;
    this.tintPoint(this.pointA);
    this.tintPoint(this.pointB);
    this.resolveLine();
    this.hookInteractable();
  }

  private hookInteractable(): void {
    if (!this.edgeTarget || isNull(this.edgeTarget)) return;
    let it = this.edgeTarget.getComponent(Interactable.getTypeName()) as Interactable;
    if (!it || isNull(it)) {
      it = this.edgeTarget.createComponent(Interactable.getTypeName()) as Interactable;
      print(`${LP_LOG} measure: edgeTarget had no Interactable; created one`);
    }
    if (!it || isNull(it)) {
      print(`${LP_LOG} measure: could not obtain Interactable on edgeTarget`);
      return;
    }
    this.interactable = it;
    this.interactable.onTriggerStart.add((e: InteractorEvent) => this.onPinch(e));
  }

  private onPinch(e: InteractorEvent): void {
    if (!this.active) return;
    const interactor = e && e.interactor;
    if (!interactor) return;
    const hit = interactor.targetHitInfo?.hit?.position ?? interactor.planecastPoint;
    if (!hit) return;
    this.placePoint(hit);
  }

  private resolveLine(): void {
    if (!this.line || isNull(this.line)) return;
    const scripts = this.line.getComponents('Component.ScriptComponent') as ScriptComponent[];
    for (const s of scripts) {
      const cand = s as unknown as LineScript;
      if (cand && typeof cand.setPoints === 'function' && typeof cand.setVisible === 'function') {
        this.lineScript = cand;
        break;
      }
    }
    if (this.lineScript) {
      this.lineScript.thickness = this.lineWidthCm;
      if (this.pointA && this.pointB) this.lineScript.setPoints(this.pointA, this.pointB);
    }
    this.showLine(this.count >= 2);
  }

  private showLine(on: boolean): void {
    if (!this.line || isNull(this.line)) return;
    if (this.lineScript) {
      this.lineScript.thickness = this.lineWidthCm;
      if (on) this.lineScript.setPoints(this.pointA, this.pointB);
      this.lineScript.setVisible(on);
    }
    this.line.enabled = on;
  }

  private tintPoint(obj: SceneObject): void {
    if (!obj || isNull(obj)) return;
    const rmv = obj.getComponent('Component.RenderMeshVisual') as RenderMeshVisual;
    if (!rmv || isNull(rmv) || !rmv.mainMaterial) return;
    const mat = rmv.mainMaterial.clone();
    mat.mainPass.baseColor = this.pointColor;
    rmv.mainMaterial = mat;
  }
}
