// LastPrintPrintController - on the authored ActivePrint SceneObject (the print brought out at 1:1).
// Owns: the print visuals (translucent white), grab (collider -> Interactable -> InteractableManipulation
//   on this unit-scale root), rotation (Turn 90° and two-hand rotate), the slider scale (on a child
//   "Scaler" so the collider node never scales), and the printed-part stand-in for support mode:
//   orange support columns at DEMO_SUPPORTS, the hook in red, done supports faded, leader lines.
// @inputs: colours, spawn pose, debug collider.
// Must not: decide verdicts, steps or text (LastPrintMain / the UI modules do).
import { Interactable } from 'InteractionKit.lspkg/Components/Interaction/Interactable/Interactable';
import { InteractableManipulation } from 'InteractionKit.lspkg/Components/Interaction/InteractableManipulation/InteractableManipulation';
import { MeshPart, RGBA } from './meshes/meshKit';
import { drawBracketBody, drawBracketHook, drawSupport, drawUnitLine } from './meshes/printMeshes';
import { drawPrint, printCentreCm } from './LastPrintShelfController';
import { PRINTS, PrintModel, getPrint } from './core/prints';

const LOG = '[LastPrint] print:';

type Model = { root: SceneObject; parts: MeshPart[] };

@component
export class LastPrintPrintController extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">Active print – grab, turn, scale; support mode</span>')
  @ui.separator
  @ui.group_start('Look')
  @input('vec4', '{0.92, 0.97, 1, 0.72}')
  @hint('Print colour (translucent white)')
  @widget(new ColorWidget())
  printColor: vec4 = new vec4(0.92, 0.97, 1, 0.72);

  @input('vec4', '{1, 0.6, 0.15, 1}')
  @hint('Support colour (support mode)')
  @widget(new ColorWidget())
  supportColor: vec4 = new vec4(1, 0.6, 0.15, 1);

  @input('vec4', '{1, 0.32, 0.26, 1}')
  @hint('Fragile hook colour (support mode)')
  @widget(new ColorWidget())
  hookColor: vec4 = new vec4(1, 0.32, 0.26, 1);

  @input
  @hint('Support column width (cm)')
  @widget(new SliderWidget(0.2, 1, 0.05))
  supportWidthCm: number = 0.5;

  @input
  @hint('Opacity of a support once it is off')
  @widget(new SliderWidget(0, 0.5, 0.01))
  removedSupportAlpha: number = 0.08;

  @input
  @hint("Opacity of the part body in support mode (reads better behind the markers)")
  @widget(new SliderWidget(0.3, 1, 0.01))
  supportBodyAlpha: number = 0.92;
  @ui.group_end

  @ui.separator
  @ui.group_start('Debug')
  @input
  @hint('Draw the grab collider')
  debugCollider: boolean = false;
  @ui.group_end

  private material: Material | null = null;
  private scaler!: SceneObject;
  private models: Record<string, Model> = {};
  private supports: Record<string, MeshPart> = {};
  private leaders: Record<string, MeshPart> = {};
  private hookPart: MeshPart | null = null;
  private bodyPart: MeshPart | null = null;
  private collider!: ColliderComponent;
  private manipulation: InteractableManipulation | null = null;
  private spawnPos: vec3 = vec3.zero();
  private current: PrintModel | null = null;
  private scale = 1;

  onAwake(): void {
    this.material = requireAsset('../Materials/MeshKitMat.mat') as Material;
    const so = this.getSceneObject();
    this.spawnPos = this.getTransform().getWorldPosition();
    // grab: collider first, then Interactable, then manipulation (all on this unit-scale root)
    this.collider = so.createComponent('Physics.ColliderComponent') as ColliderComponent;
    this.collider.shape = Shape.createBoxShape();
    this.collider.fitVisual = false;
    this.collider.debugDrawEnabled = this.debugCollider;
    so.createComponent(Interactable.getTypeName());
    this.manipulation = so.createComponent(InteractableManipulation.getTypeName()) as InteractableManipulation;
    this.manipulation.setCanTranslate(true);
    this.manipulation.setCanRotate(true);
    this.manipulation.setCanScale(false);

    this.scaler = global.scene.createSceneObject('Scaler');
    this.scaler.setParent(so);
    for (const p of PRINTS) this.buildModel(p);
    this.hide();
  }

  // ---------- public API ----------

  /** Brings a print out at the spawn point, upright, at 100 %. */
  show(id: string): void {
    const p = getPrint(id);
    if (!p) return;
    this.current = p;
    for (const key in this.models) this.models[key].root.enabled = key === id;
    this.getSceneObject().enabled = true;
    const t = this.getTransform();
    t.setWorldPosition(this.spawnPos);
    t.setWorldRotation(quat.quatIdentity());
    this.setSupportMode(false);
    this.setScale(1);
    print(`${LOG} out ${id}`);
  }

  hide(): void {
    this.current = null;
    this.getSceneObject().enabled = false;
  }

  isOut(): boolean {
    return this.current !== null;
  }

  setScale(s: number): void {
    this.scale = s;
    this.scaler.getTransform().setLocalScale(new vec3(s, s, s));
    this.updateCollider();
  }

  /** World rotation of the print as {x,y,z,w}. */
  getRotation(): { x: number; y: number; z: number; w: number } {
    const q = this.getTransform().getWorldRotation();
    return { x: q.x, y: q.y, z: q.z, w: q.w };
  }

  setRotation(q: { x: number; y: number; z: number; w: number }): void {
    this.getTransform().setWorldRotation(new quat(q.w, q.x, q.y, q.z));
  }

  /** Half height of the print right now (cm), for placing labels above/below it. */
  halfHeightCm(): number {
    return this.current ? (this.current.sizeMm.h / 20) * this.scale : 4;
  }

  halfWidthCm(): number {
    return this.current ? (Math.max(this.current.sizeMm.w, this.current.sizeMm.d) / 20) * this.scale : 4;
  }

  /** Root-local position of a print-local (base-origin) point, at the current scale. */
  rootLocal(p: { x: number; y: number; z: number }): vec3 {
    if (!this.current) return vec3.zero();
    const c = printCentreCm(this.current);
    return new vec3(p.x - c.x, p.y - c.y, p.z - c.z).uniformScale(this.scale);
  }

  /** Printed-part stand-in on/off. On: upright, true size, supports orange, hook red. */
  setSupportMode(on: boolean): void {
    for (const id in this.supports) {
      this.supports[id].sceneObject.enabled = on;
      this.leaders[id].sceneObject.enabled = false;
    }
    if (this.hookPart) {
      const c = on ? this.hookColor : this.printColor;
      this.hookPart.setColor([c.r, c.g, c.b, 1]);
      this.hookPart.setAlpha(on ? 1 : this.printColor.a);
    }
    if (this.bodyPart) this.bodyPart.setAlpha(on ? this.supportBodyAlpha : this.printColor.a);
    if (this.manipulation) this.manipulation.setCanRotate(!on);
    if (on) {
      this.getTransform().setWorldRotation(quat.quatIdentity());
      this.setScale(1);
      for (const id in this.supports) this.styleSupport(id, false, false);
    }
  }

  /**
   * Support state: `current` is bright with its leader line to `markerLocal` (root-local cm),
   * removed supports fade out, the rest stay orange.
   */
  setSupportState(currentId: string | null, removed: string[], markerLocal: Record<string, vec3>): void {
    for (const id in this.supports) {
      const isRemoved = removed.indexOf(id) >= 0;
      this.styleSupport(id, id === currentId, isRemoved);
      const leader = this.leaders[id];
      const m = markerLocal[id];
      leader.sceneObject.enabled = !isRemoved && !!m;
      if (m) this.placeLeader(id, m);
    }
  }

  // ---------- internals ----------

  private buildModel(p: PrintModel): void {
    const root = global.scene.createSceneObject('Model_' + p.id);
    root.setParent(this.scaler);
    const c = printCentreCm(p);
    root.getTransform().setLocalPosition(new vec3(-c.x, -c.y, -c.z));
    const col = this.printColor;
    const rgba: RGBA = [col.r, col.g, col.b, 1];
    const parts: MeshPart[] = [];
    if (p.id === 'bracket') {
      const body = new MeshPart(root, 'Body', this.material, rgba, drawBracketBody);
      this.bodyPart = body;
      body.setAlpha(col.a);
      this.hookPart = new MeshPart(root, 'Hook', this.material, rgba, drawBracketHook);
      this.hookPart.setAlpha(col.a);
      parts.push(body, this.hookPart);
      for (const s of p.supports) {
        const sc = this.supportColor;
        const sp = new MeshPart(root, 'Support_' + s.id, this.material, [sc.r, sc.g, sc.b, 1],
          drawSupport(s.pos, this.supportWidthCm));
        this.supports[s.id] = sp;
        const leader = new MeshPart(this.getSceneObject(), 'Leader_' + s.id, this.material, [1, 1, 1, 1], drawUnitLine(0.08));
        leader.setAlpha(0.7);
        this.leaders[s.id] = leader;
      }
    } else {
      drawPrint(p.id).forEach((d, k) => {
        const part = new MeshPart(root, 'Part' + k, this.material, rgba, d);
        part.setAlpha(col.a);
        parts.push(part);
      });
    }
    this.models[p.id] = { root, parts };
  }

  private styleSupport(id: string, isCurrent: boolean, isRemoved: boolean): void {
    const sp = this.supports[id];
    if (!sp) return;
    const c = this.supportColor;
    if (isRemoved) {
      sp.setColor([c.r, c.g, c.b, 1]);
      sp.setAlpha(this.removedSupportAlpha);
    } else if (isCurrent) {
      sp.setColor([1, 0.85, 0.5, 1]);
      sp.setAlpha(1);
    } else {
      sp.setColor([c.r, c.g, c.b, 1]);
      sp.setAlpha(0.85);
    }
  }

  private placeLeader(id: string, markerLocal: vec3): void {
    const s = this.current ? this.current.supports.find(x => x.id === id) : null;
    if (!s) return;
    // from the front of the support column to the marker, in root-local space
    const a = this.rootLocal({ x: s.pos.x, y: s.pos.y, z: s.pos.z + this.supportWidthCm / 2 });
    const d = markerLocal.sub(a);
    const len = Math.max(0.01, d.length - 1.5); // stop at the 3 cm disc's rim
    const t = this.leaders[id].sceneObject.getTransform();
    t.setLocalPosition(a);
    t.setLocalRotation(quat.rotationFromTo(vec3.right(), d.normalize()));
    this.leaders[id].setExtraScale(new vec3(len, 1, 1));
  }

  private updateCollider(): void {
    const p = this.current;
    const box = Shape.createBoxShape();
    const s = this.scale;
    box.size = p ? new vec3((p.sizeMm.w / 10) * s + 1, (p.sizeMm.h / 10) * s + 1, (p.sizeMm.d / 10) * s + 1) : new vec3(6, 6, 6);
    this.collider.shape = box;
  }
}
