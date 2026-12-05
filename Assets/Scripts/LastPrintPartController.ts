// LastPrintPartController - on the authored Print SceneObject: the one print (the Support Test part).
// Owns: the holographic part (glowing, slightly translucent, thin light outline shell), its tree
//   supports (LastPrintSupportsView), the centre snap ring on the authored SnapZone, and the print's
//   transform: grab & drag (collider -> Interactable -> InteractableManipulation on this unit-scale
//   root), two-hand rotate + zoom (zoom eases back when released), the eased snap-and-grow, Turn 90°
//   and the Zoom 3x toggle. Scale lives on a child "Scaler" so the collider node never scales.
// Emits: onReleased(world position) after each grab; LastPrintMain decides whether that snaps.
// Must not: decide guide steps, verdicts or text (LastPrintMain / core do).
import Event, { PublicApi } from 'InteractionKit.lspkg/Utils/Event';
import { Interactable } from 'InteractionKit.lspkg/Components/Interaction/Interactable/Interactable';
import { InteractableManipulation } from 'InteractionKit.lspkg/Components/Interaction/InteractableManipulation/InteractableManipulation';
import { MeshPart, RGBA } from './meshes/meshKit';
import { drawPart, drawRing } from './meshes/partMeshes';
import { LastPrintSupportsView } from './LastPrintSupportsView';
import { Tweener, EASE_MS, lerp } from './LastPrintTween';
import { partBoundsCm } from './core/part';
import type { Layer } from './core/session';

const LOG = '[LastPrint] print:';
const rgba = (c: vec4): RGBA => [c.r, c.g, c.b, 1];

@component
export class LastPrintPartController extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">Print – the Support Test part, its supports, grab / snap / zoom</span>')
  @ui.separator
  @ui.group_start('References')
  @input
  @allowUndefined
  @hint('Centre snap zone (the soft ring). The print snaps here and grows to true size.')
  snapZone: SceneObject;
  @ui.group_end

  @ui.separator
  @ui.group_start('Placement')
  @input
  @hint('Where the small print starts, relative to the snap zone (cm): to the side, a little closer')
  startOffsetCm: vec3 = new vec3(12, -1, 4);

  @input
  @hint('Releasing the print within this distance of the zone snaps it there (cm)')
  @widget(new SliderWidget(3, 20, 0.5))
  snapRadiusCm: number = 10;

  @input
  @hint('Snap ring radius (cm)')
  @widget(new SliderWidget(3, 12, 0.5))
  ringRadiusCm: number = 6.5;

  @input
  @hint('Snap-and-grow duration (ms)')
  @widget(new SliderWidget(200, 1500, 50))
  growMs: number = 600;
  @ui.group_end

  @ui.separator
  @ui.group_start('Look')
  @input('vec4', '{0.7, 0.93, 1, 0.55}')
  @hint('Print glow colour (slightly translucent)')
  @widget(new ColorWidget())
  printColor: vec4 = new vec4(0.7, 0.93, 1, 0.55);

  @input('vec4', '{0.92, 1, 1, 0.22}')
  @hint('Thin light outline around the print')
  @widget(new ColorWidget())
  outlineColor: vec4 = new vec4(0.5, 0.82, 1, 0.3);

  @input('vec4', '{0.82, 0.85, 0.88, 1}')
  @hint('Tree trunks and branches (light grey)')
  @widget(new ColorWidget())
  trunkColor: vec4 = new vec4(0.68, 0.71, 0.76, 1);

  @input('vec4', '{1, 0.3, 0.85, 1}')
  @hint('Contact tips (magenta)')
  @widget(new ColorWidget())
  tipColor: vec4 = new vec4(1, 0.3, 0.85, 1);

  @input('vec4', '{0.55, 0.95, 1, 1}')
  @hint('Glow of the trees in the current step, and the pliers')
  @widget(new ColorWidget())
  glowColor: vec4 = new vec4(0.3, 0.85, 1, 1);

  @input
  @hint('Opacity of trees that are not in the current step')
  @widget(new SliderWidget(0.05, 1, 0.05))
  dimOpacity: number = 0.55;

  @input
  @hint('Part opacity during a removal step, so the trees under it stand out (the outline gets stronger)')
  @widget(new SliderWidget(0.1, 1, 0.05))
  stepPartOpacity: number = 0.45;
  @ui.group_end

  @ui.separator
  @ui.group_start('Debug')
  @input
  @hint('Draw the grab collider')
  debugCollider: boolean = false;
  @ui.group_end

  private readonly releasedEvent = new Event<vec3>();
  readonly onReleased: PublicApi<vec3> = this.releasedEvent.publicApi();

  private tween = new Tweener();
  private material: Material | null = null;
  private scaler!: SceneObject;
  private model!: SceneObject;
  private part!: MeshPart;
  private outline!: MeshPart;
  private ring: MeshPart | null = null;
  private supports!: LastPrintSupportsView;
  private collider!: ColliderComponent;
  private manipulation: InteractableManipulation | null = null;
  private scale = 1;
  private targetScale = 1;
  private placed = false;
  private partOpacity = 1;
  private focus = 0;          // 0..1: a removal step is showing (part fades back, outline firms up)
  private focusOn = false;
  private grabbing = false;
  private centreCm = vec3.zero();
  private halfCm = vec3.one();

  onAwake(): void {
    this.material = requireAsset('../Materials/MeshKitMat.mat') as Material;
    const so = this.getSceneObject();
    this.collider = so.createComponent('Physics.ColliderComponent') as ColliderComponent;
    this.collider.shape = Shape.createBoxShape();
    this.collider.fitVisual = false;
    this.collider.debugDrawEnabled = this.debugCollider;
    so.createComponent(Interactable.getTypeName());
    this.manipulation = so.createComponent(InteractableManipulation.getTypeName()) as InteractableManipulation;
    this.manipulation.setCanTranslate(true);
    this.manipulation.setCanRotate(true);
    this.manipulation.setCanScale(false);
    this.manipulation.onManipulationStart.add(() => { this.grabbing = true; });
    this.manipulation.onManipulationEnd.add(() => this.released());

    // bounds: the part plus the build plate footprint area
    const b = partBoundsCm();
    const min = new vec3(Math.min(b.min.x, -1.9), 0, Math.min(b.min.z, -1.4));
    const max = new vec3(Math.max(b.max.x, 1.9), b.max.y, Math.max(b.max.z, 1.4));
    this.centreCm = min.add(max).uniformScale(0.5);
    this.halfCm = max.sub(min).uniformScale(0.5);

    this.scaler = global.scene.createSceneObject('Scaler');
    this.scaler.setParent(so);
    this.model = global.scene.createSceneObject('Model');
    this.model.setParent(this.scaler);
    this.model.getTransform().setLocalPosition(this.centreCm.uniformScale(-1));
    this.outline = new MeshPart(this.model, 'PartOutline', this.material, rgba(this.outlineColor), drawPart(0.03));
    this.part = new MeshPart(this.model, 'Part', this.material, rgba(this.printColor), drawPart());
    this.supports = new LastPrintSupportsView(this.model, this.material, {
      trunk: rgba(this.trunkColor), tip: rgba(this.tipColor), glow: rgba(this.glowColor),
      contact: rgba(this.tipColor), mark: [1, 0.55, 0.95, 1], pliers: rgba(this.glowColor),
      plate: [0.8, 0.92, 1, 0.12], dimOpacity: this.dimOpacity,
    });
    if (this.snapZone) {
      this.ring = new MeshPart(this.snapZone, 'SnapRing', this.material, rgba(this.glowColor), drawRing(this.ringRadiusCm, 0.25));
    }
    this.createEvent('UpdateEvent').bind(() => this.update());
    this.resetToStart();
  }

  // ---------- public API ----------

  /** Small, at the side, waiting to be pulled in. */
  resetToStart(): void {
    this.placed = false;
    this.tween.cancel('move');
    this.getTransform().setWorldPosition(this.zonePos().add(this.startOffsetCm));
    this.getTransform().setWorldRotation(quat.quatIdentity());
    this.applyScale(0.35);
    this.targetScale = 0.35;
    if (this.manipulation) this.manipulation.setCanScale(false);
  }

  /** Eases into the snap zone and grows to true size (about 0.6 s). */
  snapToCentre(done?: () => void): void {
    this.placed = true;
    const from = this.getTransform().getWorldPosition();
    const to = this.zonePos();
    const s0 = this.scale;
    const r0 = this.getTransform().getWorldRotation();
    this.targetScale = 1;
    this.tween.run('move', this.growMs, k => {
      this.getTransform().setWorldPosition(vec3.lerp(from, to, k));
      // land upright and square to the user: the pull can leave a small tilt
      this.getTransform().setWorldRotation(quat.slerp(r0, quat.quatIdentity(), k));
      this.applyScale(lerp(s0, 1, k));
    }, () => {
      print(`${LOG} snapped to the centre at true size`);
      if (done) done();
    });
    if (this.manipulation) this.manipulation.setCanScale(true);
  }

  /** Eased scale change (Zoom 2x toggle, or back to true size). */
  setDisplayScale(s: number): void {
    this.targetScale = s;
    const s0 = this.scale;
    this.tween.run('scale', EASE_MS, k => this.applyScale(lerp(s0, s, k)));
  }

  /** Eased rotation to `q` ({x,y,z,w}). */
  rotateTo(q: { x: number; y: number; z: number; w: number }): void {
    const r0 = this.getTransform().getWorldRotation();
    const r1 = new quat(q.w, q.x, q.y, q.z);
    this.tween.run('rot', EASE_MS, k => this.getTransform().setWorldRotation(quat.slerp(r0, r1, k)));
  }

  getRotation(): { x: number; y: number; z: number; w: number } {
    const q = this.getTransform().getWorldRotation();
    return { x: q.x, y: q.y, z: q.z, w: q.w };
  }

  isRotating(): boolean { return this.tween.isRunning('rot') || this.grabbing; }

  /** Layer fade: Print (part only), Supports (part + trees), Contact points (dots, part faint). */
  setLayer(layer: Layer): void {
    const s0 = this.layerVis.s;
    const c0 = this.layerVis.c;
    const t0 = this.partOpacity;
    const s1 = layer === 'supports' ? 1 : 0;
    const c1 = layer === 'contacts' ? 1 : 0;
    const t1 = layer === 'contacts' ? 0.7 : 1;
    this.tween.run('layer', EASE_MS, k => {
      this.layerVis = { s: lerp(s0, s1, k), c: lerp(c0, c1, k) };
      this.partOpacity = lerp(t0, t1, k);
    });
    print(`${LOG} layer ${layer}`);
  }

  /** Guide state: which trees glow (current step) and which are off. During a step the part fades back. */
  setSupportsState(current: string[], removed: string[]): void {
    this.supports.setState(current, removed);
    const on = current.length > 0;
    if (on === this.focusOn) return;
    this.focusOn = on;
    const f0 = this.focus;
    this.tween.run('focus', EASE_MS, k => { this.focus = lerp(f0, on ? 1 : 0, k); });
  }
  playRemoval(ids: string[]): void { this.supports.playRemoval(ids); }
  removalPlays(): number { return this.supports.playCount; }
  /** Is the pliers removal animation playing right now? (the guide strip dims meanwhile) */
  isAnimating(): boolean { return this.supports.isAnimating(); }
  /** World point on the trunk of the first of these trees, for the how-to label's leader line. */
  trunkWorld(ids: string[]): vec3 | null { return ids.length ? this.supports.trunkWorld(ids[0]) : null; }
  /** The finish's sanding map: every contact mark lit. */
  setSandingMap(on: boolean): void { this.supports.setSandingMap(on); }
  isSandingMap(): boolean { return this.supports.isSandingMap(); }
  marksCentreWorld(): vec3 | null { return this.supports.marksCentreWorld(); }
  /** World centre of the part as shown. */
  centreWorld(): vec3 { return this.getTransform().getWorldPosition(); }
  isTreeGone(id: string): boolean { return this.supports.isGone(id); }

  /** Half size of the print as shown now (cm), for laying the UI out around it. */
  halfExtentsCm(): vec3 { return this.halfCm.uniformScale(this.scale); }
  isPlaced(): boolean { return this.placed; }
  displayScale(): number { return this.scale; }

  // ---------- internals ----------

  private layerVis = { s: 1, c: 0 };

  private zonePos(): vec3 {
    return this.snapZone ? this.snapZone.getTransform().getWorldPosition() : this.getTransform().getWorldPosition();
  }

  private released(): void {
    this.grabbing = false;
    const p = this.getTransform().getWorldPosition();
    // two-hand zoom is only for a closer look: ease back to the chosen size
    const s = this.getTransform().getLocalScale().x;
    if (Math.abs(s - 1) > 1e-3) {
      const total = this.scale * s;
      this.getTransform().setLocalScale(vec3.one());
      this.applyScale(total);
      this.setDisplayScale(this.targetScale);
    }
    print(`${LOG} released at ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)} (${this.zonePos().distance(p).toFixed(1)} cm from the zone)`);
    this.releasedEvent.invoke(p);
  }

  /** Distance from the zone where a release snaps. */
  withinSnap(p: vec3): boolean { return this.zonePos().distance(p) <= this.snapRadiusCm; }

  private applyScale(s: number): void {
    this.scale = s;
    this.scaler.getTransform().setLocalScale(new vec3(s, s, s));
    const box = Shape.createBoxShape();
    // a generous target so the small part is easy to grab
    const minSize = this.placed ? 4 : 6;
    const size = this.halfCm.uniformScale(2 * s).add(new vec3(1, 1, 1));
    box.size = new vec3(Math.max(size.x, minSize), Math.max(size.y, minSize), Math.max(size.z, minSize));
    this.collider.shape = box;
  }

  private update(): void {
    this.tween.update();
    const pulse = 0.5 + 0.5 * Math.sin(getTime() * Math.PI * 2 * 0.6);
    const fade = lerp(1, this.stepPartOpacity, this.focus);
    this.part.tint(rgba(this.printColor), this.printColor.a * this.partOpacity * fade * (0.92 + 0.08 * pulse));
    this.outline.tint(rgba(this.outlineColor), Math.min(1, this.outlineColor.a * this.partOpacity * lerp(1, 2.5, this.focus)));
    this.supports.setLayerVisibility(this.layerVis.s, this.layerVis.c);
    this.supports.update();
    if (this.ring) {
      // the ring glows and pulses until the print is in; then it fades away
      const ringOp = this.placed ? 0 : 0.35 + 0.4 * pulse;
      this.ring.tint(rgba(this.glowColor), ringOp);
    }
  }
}
