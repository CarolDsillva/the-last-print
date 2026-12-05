// LastPrintShelfController - on the authored Shelf SceneObject (Preview & Fit mode).
// Owns: the user's model (the perfume shelf GLB mesh) as a translucent hologram, its transform and
//   every way to handle it:
//   - hands (IK): collider -> Interactable -> InteractableManipulation on this unit-scale root:
//     one hand grabs, moves and turns it freely (follows the hand), two hands pinch apart to scale;
//   - one hand in the preview: a rotation ring around the model (drag sideways to turn about up,
//     up / down to tilt) and a zoom handle (drag up-right to grow, down-left to shrink);
//   - True size: eases back to 100 %, keeps position and rotation, settles onto the desk stand-in.
//   Scale lives on the child "ShelfScaler" (true size x zoom), so the collider root never scales
//   for long (a two-hand pinch is folded into the zoom on release). All motion is smoothed.
// Must not: decide verdicts, badges or text (LastPrintFitMain + core/fitSession do).
import { Interactable } from 'InteractionKit.lspkg/Components/Interaction/Interactable/Interactable';
import { InteractableManipulation } from 'InteractionKit.lspkg/Components/Interaction/InteractableManipulation/InteractableManipulation';
import { InteractorEvent } from 'InteractionKit.lspkg/Core/Interactor/InteractorEvent';
import { MeshPart, RGBA } from './meshes/meshKit';
import { drawEllipseRing, drawRingArrows, drawZoomHandle, drawDesk, ellipsePoint } from './meshes/fitMeshes';
import { makeLabel } from './LastPrintTextUI';
import { Tweener, lerp } from './LastPrintTween';
import { MIN_ZOOM, MAX_ZOOM } from './core/fitSession';
import { SHELF_SIZE_MM } from './core/shelf';

const LOG = '[LastPrint] shelf:';
const rgba = (c: vec4): RGBA => [c.r, c.g, c.b, 1];
const RING_SEGMENTS = 12;

type Drag = { kind: 'ring' | 'zoom'; p0: vec3; rot0: quat; zoom0: number };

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
  @hint('Desk stand-in: its position is the top of the surface the model settles on')
  desk: SceneObject;
  @ui.group_end

  @ui.separator
  @ui.group_start('Look')
  @input('vec4', '{0.7, 0.93, 1, 0.6}')
  @hint('Hologram colour of the model (slightly translucent)')
  @widget(new ColorWidget())
  printColor: vec4 = new vec4(0.7, 0.93, 1, 0.6);

  @input('vec4', '{0.3, 0.85, 1, 0.85}')
  @hint('Rotation ring and zoom handle')
  @widget(new ColorWidget())
  handleColor: vec4 = new vec4(0.3, 0.85, 1, 0.85);

  @input('vec4', '{0.85, 0.93, 1, 0.16}')
  @hint('Desk stand-in')
  @widget(new ColorWidget())
  deskColor: vec4 = new vec4(0.85, 0.93, 1, 0.16);

  @input
  @hint('Desk stand-in size: width, thickness, depth (cm)')
  deskSizeCm: vec3 = new vec3(40, 0.6, 22);

  @input
  @hint('Space between the model and the ring (cm)')
  @widget(new SliderWidget(0.5, 6, 0.1))
  ringPadCm: number = 2.2;
  @ui.group_end

  @ui.separator
  @ui.group_start('Handling')
  @input
  @hint('Ring: degrees of turn per cm the hand moves')
  @widget(new SliderWidget(1, 20, 0.5))
  degPerCm: number = 6;

  @input
  @hint('Zoom handle: zoom grows by e^(k x cm moved)')
  @widget(new SliderWidget(0.02, 0.3, 0.01))
  zoomPerCm: number = 0.15;

  @input
  @hint('Smoothing of ring / handle motion (higher = snappier)')
  @widget(new SliderWidget(2, 30, 1))
  smoothing: number = 12;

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
  private visual!: RenderMeshVisual;
  private modelMat: Material | null = null;
  private ringRoot!: SceneObject;
  private ring!: MeshPart;
  private arrows!: MeshPart;
  private segments: SceneObject[] = [];
  private handle!: SceneObject;
  private handleKnob!: MeshPart;
  private turnLabel!: Text;
  private zoomLabel!: Text;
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
  private fade = 1;

  onAwake(): void {
    this.material = requireAsset('../Materials/MeshKitMat.mat') as Material;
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

  /** Eases back to true size (100 %), keeps position and rotation, settles onto the desk. */
  trueSize(done?: () => void): void {
    this.drag = null;
    const z0 = this.zoom;
    const p0 = this.getTransform().getWorldPosition();
    const p1 = this.settledPosition(1, this.rot);
    this.tween.run('true', this.trueSizeMs, k => {
      this.zoom = Math.exp(lerp(Math.log(z0), 0, k));
      this.targetZoom = this.zoom;
      this.getTransform().setWorldPosition(vec3.lerp(p0, p1, k));
      this.applyZoom();
    }, () => {
      this.zoom = 1;
      this.targetZoom = 1;
      this.applyZoom();
      print(`${LOG} back to true size, settled at y=${p1.y.toFixed(2)}`);
      if (done) done();
    });
  }

  /** World-axis size of the model as shown (cm): its rotated bounding box. */
  boundsCm(): vec3 {
    return this.worldHalf(this.getZoom(), this.getTransform().getWorldRotation()).uniformScale(2);
  }

  /** Mesh units -> cm at true size. */
  trueScale(): number { return this.unitScale; }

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
    const model = global.scene.createSceneObject('ShelfModel');
    model.setParent(this.scaler);
    model.getTransform().setLocalPosition(this.centreMesh.uniformScale(-1));
    this.visual = model.createComponent('Component.RenderMeshVisual') as RenderMeshVisual;
    if (this.shelfMesh) this.visual.mesh = this.shelfMesh;
    if (this.material) {
      this.modelMat = this.material.clone();
      this.visual.mainMaterial = this.modelMat;
      this.modelMat.mainPass.blendMode = BlendMode.Normal;
      this.modelMat.mainPass.depthWrite = false;
    }
    this.applyZoom();
  }

  private buildHandles(): void {
    this.ringRoot = global.scene.createSceneObject('RotationRing');
    this.ringRoot.setParent(this.getSceneObject().getParent());
    this.ring = new MeshPart(this.ringRoot, 'RingVisual', this.material, rgba(this.handleColor), drawEllipseRing(10, 5, 0.3));
    this.arrows = new MeshPart(this.ringRoot, 'RingArrows', this.material, rgba(this.handleColor), drawRingArrows(10, 5, 1));
    for (let i = 0; i < RING_SEGMENTS; i++) {
      this.segments.push(this.makeTarget('RingSegment' + i, this.ringRoot, new vec3(2.2, 2.2, 2), 'ring'));
    }
    this.handle = this.makeTarget('ZoomHandle', this.ringRoot, new vec3(3, 3, 2.4), 'zoom');
    this.handleKnob = new MeshPart(this.handle, 'ZoomKnob', this.material, rgba(this.handleColor), drawZoomHandle(0.7));
    this.turnLabel = makeLabel(this.ringRoot, 'RingLabel', 8, 1.1, new vec4(0.8, 0.95, 1, 1), 'center', 30);
    this.turnLabel.text = 'Drag the ring to turn';
    this.zoomLabel = makeLabel(this.handle, 'ZoomLabel', 5, 1.1, new vec4(0.8, 0.95, 1, 1), 'center', 30);
    this.zoomLabel.text = 'Zoom';
    this.zoomLabel.getSceneObject().getTransform().setLocalPosition(new vec3(0, -2.1, 0));
    this.ringSize = new vec2(0, 0);
    this.layoutRing(true);
  }

  private buildDesk(): void {
    if (!this.desk) return;
    const d = this.deskSizeCm;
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
      const yaw = quat.angleAxis(m.x * this.degPerCm * Math.PI / 180, vec3.up());
      const pitch = quat.angleAxis(-m.y * this.degPerCm * Math.PI / 180, vec3.right());
      this.targetRot = yaw.multiply(pitch).multiply(d.rot0);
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
    const c = rgba(this.handleColor);
    const a = on ? 1 : this.handleColor.a;
    if (kind === 'ring') { this.ring.tint(c, a); this.arrows.tint(c, a); } else this.handleKnob.tint(c, a);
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

  /** Ring and handle follow the model and fit around what is shown (rebuilt when it changes size). */
  private layoutRing(force = false): void {
    const t = this.getTransform();
    this.ringRoot.getTransform().setWorldPosition(t.getWorldPosition().add(new vec3(0, 0, this.worldHalf(this.getZoom(), t.getWorldRotation()).z + 0.5)));
    const h = this.worldHalf(this.getZoom(), t.getWorldRotation());
    const rx = h.x + this.ringPadCm + 1;
    const ry = h.y + this.ringPadCm;
    const changed = Math.abs(rx - this.ringSize.x) / Math.max(1, rx) > 0.03 || Math.abs(ry - this.ringSize.y) / Math.max(1, ry) > 0.03;
    if (!force && !changed) return;
    this.ringSize = new vec2(rx, ry);
    this.ring.setDraw(drawEllipseRing(rx, ry, 0.3));
    this.arrows.setDraw(drawRingArrows(rx, ry, 1));
    for (let i = 0; i < this.segments.length; i++) {
      // evenly round the ring (the zoom handle sits outside it, lower left)
      const a = Math.PI / 2 + ((i + 0.5) / this.segments.length) * Math.PI * 2; // 105°, 135°, ...
      const [x, y] = ellipsePoint(rx, ry, a);
      this.segments[i].getTransform().setLocalPosition(new vec3(x, y, 0));
    }
    const [hx, hy] = ellipsePoint(rx + 3, ry + 3, (210 * Math.PI) / 180); // in the gap between two ring targets
    this.handle.getTransform().setLocalPosition(new vec3(hx, hy, 0.5));
    this.turnLabel.getSceneObject().getTransform().setLocalPosition(new vec3(0, ry + 1.4, 0));
  }

  private fadeIn(): void {
    this.tween.run('fade', 300, k => { this.fade = k; });
  }

  private update(): void {
    this.tween.update();
    const dt = Math.min(0.1, getDeltaTime());
    const t = this.getTransform();
    if (!this.grabbing && !this.tween.isRunning('true')) {
      const k = 1 - Math.exp(-this.smoothing * dt);
      if (Math.abs(this.targetZoom - this.zoom) > 1e-4) {
        this.zoom = Math.exp(lerp(Math.log(this.zoom), Math.log(this.targetZoom), k));
        if (Math.abs(this.targetZoom - this.zoom) < 1e-4) this.zoom = this.targetZoom;
        this.applyZoom();
      }
      this.rot = quat.slerp(this.rot, this.targetRot, k);
      t.setWorldRotation(this.rot);
    }
    if (this.modelMat) {
      const pulse = 0.5 + 0.5 * Math.sin(getTime() * Math.PI * 2 * 0.6);
      const c = this.printColor;
      this.modelMat.mainPass.baseColor = new vec4(c.r, c.g, c.b, c.a * this.fade * (0.92 + 0.08 * pulse));
    }
    this.layoutRing();
  }
}
