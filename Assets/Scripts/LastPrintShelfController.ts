// LastPrintShelfController - on the authored Shelf SceneObject (Preview & Fit mode).
// Owns: the user's model (the perfume shelf GLB) as a legible hologram (bright translucent body,
//   crisp edge outline from the STL's sharp edges, soft glow disc on the desk), its transform and
//   every way to handle it:
//   - hands (IK): collider -> Interactable -> InteractableManipulation on this unit-scale root:
//     one hand grabs, moves and turns it freely, two hands pinch apart to scale;
//   - one hand in the preview: a turntable ring lying around the model's base (about 1.3x its
//     footprint; drag sideways to turn, up / down to tilt) and a zoom knob at the ring's front-right
//     (drag up-right to grow, down-left to shrink). Zoom and tilt keep the model's base where it is;
//   - True size: eases back to 100 % and upright (keeps the yaw), settles onto the desk.
//   It starts turned a little (startYawDeg) so the front lip, floor and back panel all read.
//   Scale lives on the child "ShelfScaler" (true size x zoom); a two-hand pinch folds into the zoom.
// Must not: decide verdicts, badges or text (LastPrintFitMain + core/fitSession do).
import { Interactable } from 'InteractionKit.lspkg/Components/Interaction/Interactable/Interactable';
import { InteractableManipulation } from 'InteractionKit.lspkg/Components/Interaction/InteractableManipulation/InteractableManipulation';
import { InteractorEvent } from 'InteractionKit.lspkg/Core/Interactor/InteractorEvent';
import { MeshPart, RGBA } from './meshes/meshKit';
import { drawFlatRing, drawZoomHandle, drawDesk, drawUnitDisc } from './meshes/fitMeshes';
import { makeLabel } from './LastPrintTextUI';
import { Tweener, lerp } from './LastPrintTween';
import { MIN_ZOOM, MAX_ZOOM } from './core/fitSession';
import { SHELF_SIZE_MM } from './core/shelf';

const LOG = '[LastPrint] shelf:';
const rgba = (c: vec4): RGBA => [c.r, c.g, c.b, 1];
const RING_SEGMENTS = 12;
const DEG = Math.PI / 180;

type Drag = { kind: 'ring' | 'zoom'; p0: vec3; rot0: quat; zoom0: number };

/** Yaw (about world up) of a rotation, from where its right axis points. */
export function yawOf(q: quat): number {
  const r = q.multiplyVec3(vec3.right());
  return Math.atan2(-r.z, r.x);
}

@component
export class LastPrintShelfController extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">Shelf – your model: grab, turn, zoom, True size</span>')
  @ui.separator
  @ui.group_start('References')
  @input
  @hint('The model mesh (Assets/Prints/perfume-shelf.glb > PerfumeShelf)')
  shelfMesh: RenderMesh;

  @input
  @allowUndefined
  @hint('Its sharp-edge outline (Assets/Prints/perfume-shelf-edges.glb, from tools/stlEdgesToGlb.mjs)')
  shelfEdges: RenderMesh;

  @input
  @allowUndefined
  @hint('Desk stand-in: its position is the top of the surface the model settles on')
  desk: SceneObject;
  @ui.group_end

  @ui.separator
  @ui.group_start('Look')
  @input('vec4', '{0.78, 0.97, 1, 0.62}')
  @hint('Hologram body colour (translucent)')
  @widget(new ColorWidget())
  printColor: vec4 = new vec4(0.78, 0.97, 1, 0.62);

  @input('vec4', '{0.9, 1, 1, 1}')
  @hint('Edge outline colour')
  @widget(new ColorWidget())
  edgeColor: vec4 = new vec4(0.9, 1, 1, 1);

  @input('vec4', '{0.3, 0.85, 1, 0.8}')
  @hint('Turntable ring and zoom knob (hover makes them brighter)')
  @widget(new ColorWidget())
  handleColor: vec4 = new vec4(0.3, 0.85, 1, 0.8);

  @input('vec4', '{0.85, 0.93, 1, 0.32}')
  @hint('Desk stand-in')
  @widget(new ColorWidget())
  deskColor: vec4 = new vec4(0.85, 0.93, 1, 0.32);

  @input
  @hint('Turn at the start (degrees about up) so the lip, floor and back panel read')
  @widget(new SliderWidget(-60, 60, 1))
  startYawDeg: number = 28;
  @ui.group_end

  @ui.separator
  @ui.group_start('Handling')
  @input
  @hint('Ring size relative to the model footprint')
  @widget(new SliderWidget(1.05, 2, 0.05))
  ringScale: number = 1.3;

  @input
  @hint('Ring: degrees of turn per cm the hand moves')
  @widget(new SliderWidget(1, 20, 0.5))
  degPerCm: number = 9;

  @input
  @hint('Zoom knob: zoom grows by e^(k x cm moved)')
  @widget(new SliderWidget(0.02, 0.3, 0.01))
  zoomPerCm: number = 0.15;

  @input
  @hint('True size: ease-back duration (ms)')
  @widget(new SliderWidget(150, 1500, 50))
  trueSizeMs: number = 450;
  @ui.group_end

  @ui.separator
  @ui.group_start('Debug')
  @input
  @hint('Draw the pinch-target colliders')
  debugColliders: boolean = false;
  @ui.group_end

  private tween = new Tweener();
  private material: Material | null = null;
  private collider!: ColliderComponent;
  private manipulation!: InteractableManipulation;
  private scaler!: SceneObject;
  private bodyMat: Material | null = null;
  private edgeMat: Material | null = null;
  private glowOuter!: MeshPart;
  private glowInner!: MeshPart;
  private glowRoot!: SceneObject;
  private ringRoot!: SceneObject;
  private ring!: MeshPart;
  private segments: SceneObject[] = [];
  private knob!: SceneObject;
  private knobPart!: MeshPart;
  private turnLabel!: Text;
  private deskPart: MeshPart | null = null;

  private unitScale = 0.1;           // mesh units -> cm at true size (from the mesh bounds)
  private centreMesh = vec3.zero();  // mesh-space centre of the model
  private halfCm = vec3.one();       // half extents at true size, model axes (cm)
  private zoom = 1;
  private targetZoom = 1;
  private rot = quat.quatIdentity();
  private targetRot = quat.quatIdentity();
  private grabbing = false;
  private drag: Drag | null = null;
  private ringSize = new vec2(0, 0);
  private ringUsed = false;
  private hoverRing = false;
  private hoverKnob = false;
  private fade = 1;
  private glowLevel = -1;

  onAwake(): void {
    this.material = requireAsset('../Materials/MeshKitMat.mat') as Material;
    this.rot = quat.angleAxis(this.startYawDeg * DEG, vec3.up());
    this.targetRot = this.rot;
    this.getTransform().setWorldRotation(this.rot);
    this.buildModel();
    this.buildHandles();
    this.buildDesk();
    this.settleOnDesk(1);
    this.createEvent('UpdateEvent').bind(() => this.update());
    this.createEvent('OnEnableEvent').bind(() => this.fadeIn());
  }

  // ---------- public API ----------

  /** Shown size relative to true size (includes a two-hand pinch in progress). */
  getZoom(): number {
    const s = this.getTransform().getLocalScale().x;
    return this.zoom * (this.grabbing ? s : 1);
  }

  getRotation(): { x: number; y: number; z: number; w: number } {
    const q = this.getTransform().getWorldRotation();
    return { x: q.x, y: q.y, z: q.z, w: q.w };
  }

  isBusy(): boolean { return this.grabbing || this.drag !== null || this.tween.isRunning('true'); }

  /** Eases back to true size (100 %) and upright (keeps the yaw), and settles onto the desk. */
  trueSize(done?: () => void): void {
    this.drag = null;
    const z0 = this.zoom;
    const r0 = this.rot;
    const r1 = quat.angleAxis(yawOf(r0), vec3.up());
    const p0 = this.getTransform().getWorldPosition();
    const p1 = this.settledPosition(1, r1);
    this.tween.run('true', this.trueSizeMs, k => {
      this.zoom = Math.exp(lerp(Math.log(z0), 0, k));
      this.targetZoom = this.zoom;
      this.rot = quat.slerp(r0, r1, k);
      this.targetRot = this.rot;
      this.getTransform().setWorldRotation(this.rot);
      this.getTransform().setWorldPosition(vec3.lerp(p0, p1, k));
      this.applyZoom();
    }, () => {
      this.zoom = 1;
      this.targetZoom = 1;
      this.rot = r1;
      this.targetRot = r1;
      this.getTransform().setWorldRotation(r1);
      this.getTransform().setWorldPosition(p1);
      this.applyZoom();
      print(`${LOG} back to true size and upright (yaw ${(yawOf(r1) / DEG).toFixed(1)}°), settled at y=${p1.y.toFixed(2)}`);
      if (done) done();
    });
  }

  /** World-axis size of the model as shown (cm): its rotated bounding box. */
  boundsCm(): vec3 {
    return this.worldHalf(this.getZoom(), this.getTransform().getWorldRotation()).uniformScale(2);
  }

  /** Mesh units -> cm at true size. */
  trueScale(): number { return this.unitScale; }

  /** For the fit ghosts: the model and outline meshes, and the mesh-space base-centre point. */
  modelMesh(): RenderMesh { return this.shelfMesh; }
  edgeMesh(): RenderMesh | null { return this.shelfEdges || null; }
  meshBaseCentre(): vec3 {
    const mn = this.shelfMesh ? this.shelfMesh.aabbMin : new vec3(-87, 0, -32);
    return new vec3(this.centreMesh.x, mn.y, this.centreMesh.z);
  }

  // ---------- build ----------

  private buildModel(): void {
    const so = this.getSceneObject();
    this.collider = so.createComponent('Physics.ColliderComponent') as ColliderComponent;
    this.collider.shape = Shape.createBoxShape();
    this.collider.fitVisual = false;
    this.collider.debugDrawEnabled = this.debugColliders;
    so.createComponent(Interactable.getTypeName());
    this.manipulation = so.createComponent(InteractableManipulation.getTypeName()) as InteractableManipulation;
    this.manipulation.setCanTranslate(true);
    this.manipulation.setCanRotate(true);
    this.manipulation.setCanScale(true);
    this.manipulation.onManipulationStart.add(() => { this.grabbing = true; this.drag = null; this.tween.cancel('true'); });
    this.manipulation.onManipulationEnd.add(() => this.released());

    // true size from the mesh itself: its width along X is the shelf's 174.25 mm
    const mn = this.shelfMesh ? this.shelfMesh.aabbMin : new vec3(-87, 0, -32);
    const mx = this.shelfMesh ? this.shelfMesh.aabbMax : new vec3(87, 59.5, 32);
    const w = Math.max(1e-6, mx.x - mn.x);
    this.unitScale = SHELF_SIZE_MM.w / 10 / w;
    this.centreMesh = mn.add(mx).uniformScale(0.5);
    this.halfCm = mx.sub(mn).uniformScale(0.5 * this.unitScale);
    print(`${LOG} mesh bounds ${w.toFixed(2)} x ${(mx.y - mn.y).toFixed(2)} x ${(mx.z - mn.z).toFixed(2)} units, ` +
      `true size ${(this.halfCm.x * 2).toFixed(2)} x ${(this.halfCm.y * 2).toFixed(2)} x ${(this.halfCm.z * 2).toFixed(2)} cm (scale ${this.unitScale.toFixed(4)})`);

    this.scaler = global.scene.createSceneObject('ShelfScaler');
    this.scaler.setParent(so);
    const res = this.addMeshes(this.scaler, 'ShelfModel', 'ShelfOutline', this.centreMesh.uniformScale(-1));
    this.bodyMat = res.body;
    this.edgeMat = res.edges;
    this.applyZoom();
  }

  /** The body (translucent, softly emissive) and its outline (bright), both offset by `offset` (mesh units). */
  private addMeshes(parent: SceneObject, bodyName: string, edgeName: string, offset: vec3): { body: Material | null; edges: Material | null } {
    const out: { body: Material | null; edges: Material | null } = { body: null, edges: null };
    const body = global.scene.createSceneObject(bodyName);
    body.setParent(parent);
    body.getTransform().setLocalPosition(offset);
    const v = body.createComponent('Component.RenderMeshVisual') as RenderMeshVisual;
    if (this.shelfMesh) v.mesh = this.shelfMesh;
    if (this.material) {
      out.body = this.material.clone();
      out.body.mainPass.blendMode = BlendMode.Normal;
      out.body.mainPass.depthWrite = false;
      setEmissive(out.body, new vec3(0.18, 0.42, 0.5));
      v.mainMaterial = out.body;
    }
    if (this.shelfEdges) {
      const e = global.scene.createSceneObject(edgeName);
      e.setParent(parent);
      e.getTransform().setLocalPosition(offset);
      const ev = e.createComponent('Component.RenderMeshVisual') as RenderMeshVisual;
      ev.mesh = this.shelfEdges;
      if (this.material) {
        out.edges = this.material.clone();
        out.edges.mainPass.blendMode = BlendMode.Normal;
        out.edges.mainPass.depthWrite = false;
        setEmissive(out.edges, new vec3(0.55, 0.95, 1));
        ev.mainMaterial = out.edges;
      }
    }
    return out;
  }

  private buildHandles(): void {
    const parent = this.getSceneObject().getParent();
    // soft glow disc on the desk where it rests
    this.glowRoot = global.scene.createSceneObject('ShelfGlow');
    this.glowRoot.setParent(parent);
    this.glowOuter = new MeshPart(this.glowRoot, 'GlowOuter', this.material, [0.55, 0.92, 1, 1], drawUnitDisc());
    this.glowOuter.setAlpha(0.12);
    this.glowInner = new MeshPart(this.glowRoot, 'GlowInner', this.material, [0.8, 0.98, 1, 1], drawUnitDisc());
    this.glowInner.setAlpha(0.16);

    this.ringRoot = global.scene.createSceneObject('RotationRing');
    this.ringRoot.setParent(parent);
    this.ring = new MeshPart(this.ringRoot, 'RingVisual', this.material, rgba(this.handleColor), drawFlatRing(10, 5, 0.32));
    this.ring.setAlpha(this.handleColor.a);
    for (let i = 0; i < RING_SEGMENTS; i++) {
      this.segments.push(this.makeTarget('RingSegment' + i, this.ringRoot, new vec3(2.2, 2.2, 2.2), 'ring'));
    }
    this.knob = this.makeTarget('ZoomHandle', this.ringRoot, new vec3(3, 3, 2.4), 'zoom');
    this.knobPart = new MeshPart(this.knob, 'ZoomKnob', this.material, rgba(this.handleColor), drawZoomHandle(0.7));
    this.knobPart.setAlpha(this.handleColor.a);
    const zl = makeLabel(this.knob, 'ZoomLabel', 5, 1.1, new vec4(0.85, 0.97, 1, 1), 'center', 30);
    zl.text = 'Zoom';
    zl.getSceneObject().getTransform().setLocalPosition(new vec3(0, -2.1, 0));
    const tl = global.scene.createSceneObject('RingLabelRow');
    tl.setParent(this.ringRoot);
    this.turnLabel = makeLabel(tl, 'RingLabel', 9, 1.1, new vec4(0.85, 0.97, 1, 1), 'center', 30);
    this.turnLabel.text = 'Drag the ring to turn';
    this.ringSize = new vec2(0, 0);
    this.layoutHandles(true);
  }

  private buildDesk(): void {
    if (!this.desk) return;
    const d = new vec3(40, 0.6, 22);
    this.deskPart = new MeshPart(this.desk, 'DeskSlab', this.material, rgba(this.deskColor), drawDesk(d.x, d.z, d.y));
    this.deskPart.setAlpha(this.deskColor.a);
  }

  /** Collider first, Interactable second (IK registers the collider when the Interactable starts). */
  private makeTarget(name: string, parent: SceneObject, size: vec3, kind: 'ring' | 'zoom'): SceneObject {
    const so = global.scene.createSceneObject(name);
    so.setParent(parent);
    const col = so.createComponent('Physics.ColliderComponent') as ColliderComponent;
    const box = Shape.createBoxShape();
    box.size = size;
    col.shape = box;
    col.fitVisual = false;
    col.debugDrawEnabled = this.debugColliders;
    const it = so.createComponent(Interactable.getTypeName()) as Interactable;
    it.onTriggerStart.add((e: InteractorEvent) => this.dragStart(kind, e));
    it.onTriggerUpdate.add((e: InteractorEvent) => this.dragUpdate(e));
    it.onTriggerEnd.add(() => this.dragEnd());
    it.onTriggerEndOutside.add(() => this.dragEnd());
    it.onTriggerCanceled.add(() => this.dragEnd());
    it.onHoverEnter.add(() => this.hover(kind, true));
    it.onHoverExit.add(() => this.hover(kind, false));
    return so;
  }

  // ---------- one-hand handles ----------

  private handPoint(e: InteractorEvent): vec3 | null {
    const it = e && e.interactor;
    if (!it) return null;
    return it.endPoint || it.planecastPoint || it.targetHitPosition || null;
  }

  private dragStart(kind: 'ring' | 'zoom', e: InteractorEvent): void {
    const p = this.handPoint(e);
    if (!p || this.grabbing) return;
    this.tween.cancel('true');
    this.drag = { kind, p0: p, rot0: this.targetRot, zoom0: this.targetZoom };
    print(`${LOG} ${kind} drag start`);
  }

  private dragUpdate(e: InteractorEvent): void {
    const d = this.drag;
    if (!d) return;
    const p = this.handPoint(e);
    if (!p) return;
    const m = p.sub(d.p0);
    if (d.kind === 'ring') {
      const yaw = quat.angleAxis(m.x * this.degPerCm * DEG, vec3.up());
      const pitch = quat.angleAxis(-m.y * this.degPerCm * DEG, vec3.right());
      this.targetRot = yaw.multiply(pitch).multiply(d.rot0);
      if (!this.ringUsed && m.length > 0.5) this.ringUsed = true;
    } else {
      const z = d.zoom0 * Math.exp((m.x + m.y) * this.zoomPerCm);
      this.targetZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z));
    }
  }

  private dragEnd(): void {
    if (!this.drag) return;
    print(`${LOG} ${this.drag.kind} drag end: zoom ${this.targetZoom.toFixed(2)}`);
    this.drag = null;
  }

  private hover(kind: 'ring' | 'zoom', on: boolean): void {
    if (kind === 'ring') this.hoverRing = on; else this.hoverKnob = on;
    const lit: RGBA = [0.78, 1, 1, 1];
    const base = rgba(this.handleColor);
    if (kind === 'ring') this.ring.tint(on ? lit : base, on ? 1 : this.handleColor.a);
    else this.knobPart.tint(on ? lit : base, on ? 1 : this.handleColor.a);
  }

  // ---------- internals ----------

  private released(): void {
    this.grabbing = false;
    const t = this.getTransform();
    const s = t.getLocalScale().x;
    if (Math.abs(s - 1) > 1e-3) {
      // fold a two-hand pinch into the zoom: the root goes back to unit scale, nothing jumps
      this.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.zoom * s));
      t.setLocalScale(vec3.one());
      this.applyZoom();
    }
    this.targetZoom = this.zoom;
    this.rot = t.getWorldRotation();
    this.targetRot = this.rot;
    print(`${LOG} released at zoom ${this.zoom.toFixed(2)}`);
  }

  private applyZoom(): void {
    const s = this.unitScale * this.zoom;
    this.scaler.getTransform().setLocalScale(new vec3(s, s, s));
    const box = Shape.createBoxShape();
    const size = this.halfCm.uniformScale(2 * this.zoom).add(new vec3(0.6, 0.6, 0.6));
    box.size = new vec3(Math.max(size.x, 3), Math.max(size.y, 3), Math.max(size.z, 3));
    this.collider.shape = box;
  }

  /** Half size of the rotated model's world bounding box at zoom z (cm). */
  private worldHalf(z: number, r: quat): vec3 {
    const h = this.halfCm.uniformScale(z);
    const ax = r.multiplyVec3(vec3.right());
    const ay = r.multiplyVec3(vec3.up());
    const az = r.multiplyVec3(vec3.forward());
    return new vec3(
      Math.abs(ax.x) * h.x + Math.abs(ay.x) * h.y + Math.abs(az.x) * h.z,
      Math.abs(ax.y) * h.x + Math.abs(ay.y) * h.y + Math.abs(az.y) * h.z,
      Math.abs(ax.z) * h.x + Math.abs(ay.z) * h.y + Math.abs(az.z) * h.z,
    );
  }

  /** Where the root goes so the model at zoom z rests on the desk top (x and z unchanged). */
  private settledPosition(z: number, r: quat): vec3 {
    const p = this.getTransform().getWorldPosition();
    if (!this.desk) return p;
    const top = this.desk.getTransform().getWorldPosition().y;
    return new vec3(p.x, top + this.worldHalf(z, r).y, p.z);
  }

  private settleOnDesk(z: number): void {
    this.getTransform().setWorldPosition(this.settledPosition(z, this.getTransform().getWorldRotation()));
  }

  /** Ring, knob, label and glow follow the model's base and footprint. */
  private layoutHandles(force = false): void {
    const t = this.getTransform();
    const p = t.getWorldPosition();
    const h = this.worldHalf(this.getZoom(), t.getWorldRotation());
    const baseY = p.y - h.y;
    this.ringRoot.getTransform().setWorldPosition(new vec3(p.x, baseY + 0.2, p.z));
    const rx = Math.max(this.ringScale * h.x, 7);
    const rz = Math.max(this.ringScale * h.z, 4.5);
    // the glow sits on the desk under the model, fading as the model is lifted off it
    const top = this.desk ? this.desk.getTransform().getWorldPosition().y : baseY;
    const lift = Math.max(0, baseY - top);
    this.glowRoot.getTransform().setWorldPosition(new vec3(p.x, top + 0.03, p.z));
    this.glowOuter.setExtraScale(new vec3(h.x * 1.25, 1, h.z * 1.6));
    this.glowInner.setExtraScale(new vec3(h.x * 0.95, 1.2, h.z * 1.05));
    const g = Math.max(0, 1 - lift / 8) * this.fade;
    if (Math.abs(g - this.glowLevel) > 0.01) {
      // tint only (no mesh rebuild): this runs every frame
      this.glowLevel = g;
      this.glowOuter.tint([0.55, 0.92, 1, 1], 0.12 * g);
      this.glowInner.tint([0.8, 0.98, 1, 1], 0.16 * g);
    }
    // the hint goes after the first turn, by the ring or by grabbing the model (or hideRingHint)
    if (!this.ringUsed && Math.abs(quat.angleBetween(this.getTransform().getWorldRotation(), this.startRot())) > 3 * DEG) this.ringUsed = true;
    if (this.ringUsed && this.turnLabel.getSceneObject().enabled) this.turnLabel.getSceneObject().enabled = false;
    const changed = Math.abs(rx - this.ringSize.x) / rx > 0.03 || Math.abs(rz - this.ringSize.y) / rz > 0.03;
    if (!force && !changed) return;
    this.ringSize = new vec2(rx, rz);
    this.ring.setDraw(drawFlatRing(rx, rz, 0.32));
    for (let i = 0; i < this.segments.length; i++) {
      const a = (i / this.segments.length) * Math.PI * 2; // 0° at the right end, 90° at the front
      this.segments[i].getTransform().setLocalPosition(new vec3(Math.cos(a) * rx, 0, Math.sin(a) * rz));
    }
    // knob at the ring's front-right, outside it and raised above the ring targets (no collider overlap)
    const ka = 50 * DEG;
    this.knob.getTransform().setLocalPosition(new vec3(Math.cos(ka) * (rx + 2.6), 2.6, Math.sin(ka) * (rz + 2.6)));
    // on the ring's front edge (not under it, where the assistant line is)
    this.turnLabel.getSceneObject().getTransform().setLocalPosition(new vec3(0, 0.7, rz + 0.6));
  }

  private fadeIn(): void {
    this.tween.run('fade', 300, k => { this.fade = k; });
  }

  /** Hides "Drag the ring to turn" for good (e.g. once the user has moved on to measuring). */
  hideRingHint(): void { this.ringUsed = true; }

  private startRot(): quat { return quat.angleAxis(this.startYawDeg * DEG, vec3.up()); }

  private update(): void {
    this.tween.update();
    const dt = Math.min(0.1, getDeltaTime());
    const t = this.getTransform();
    if (!this.grabbing && !this.tween.isRunning('true')) {
      const k = 1 - Math.exp(-12 * dt);
      const before = this.worldHalf(this.zoom, this.rot).y;
      let moved = false;
      if (Math.abs(this.targetZoom - this.zoom) > 1e-4) {
        this.zoom = Math.exp(lerp(Math.log(this.zoom), Math.log(this.targetZoom), k));
        if (Math.abs(this.targetZoom - this.zoom) < 1e-4) this.zoom = this.targetZoom;
        this.applyZoom();
        moved = true;
      }
      if (quat.angleBetween(this.rot, this.targetRot) > 1e-4) {
        this.rot = quat.slerp(this.rot, this.targetRot, k);
        t.setWorldRotation(this.rot);
        moved = true;
      }
      if (moved) {
        // zoom and tilt keep the base where it is (grows up from the desk, never through it)
        const after = this.worldHalf(this.zoom, this.rot).y;
        const p = t.getWorldPosition();
        t.setWorldPosition(new vec3(p.x, p.y + after - before, p.z));
      }
    }
    const pulse = 0.5 + 0.5 * Math.sin(getTime() * Math.PI * 2 * 0.6);
    if (this.bodyMat) {
      const c = this.printColor;
      this.bodyMat.mainPass.baseColor = new vec4(c.r, c.g, c.b, c.a * this.fade * (0.94 + 0.06 * pulse));
    }
    if (this.edgeMat) {
      const c = this.edgeColor;
      this.edgeMat.mainPass.baseColor = new vec4(c.r, c.g, c.b, c.a * this.fade);
    }
    this.layoutHandles();
  }
}

/** Sets the lit material's emissive port (MeshKitMat graph); ignored if the port is missing. */
export function setEmissive(m: Material, c: vec3): void {
  try { (m.mainPass as any).Port_Emissive_N006 = c; } catch (e) { /* not this material */ }
}
