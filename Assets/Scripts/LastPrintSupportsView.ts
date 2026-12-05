// LastPrintSupportsView - the PLA tree supports under the part, the contact-point dots, the marks left
// where a tree came off, and the pliers animation. Plain helper (not a component), owned by
// LastPrintPartController and driven every frame by it.
// Looks: light-grey trunks/branches, magenta tips; the current step's trees glow cyan-white and pulse,
//   the others dim; removed trees are gone. Layers fade: supports (trees) and contact points (dots).
// Removal animation (about 1.5 s): pliers grip the trunk near the plate, twist a quarter turn, lift
//   the tree away while it fades, then the marks where its tips touched glow briefly.
// Must not: decide which step is current (LastPrintMain / core/guide.ts do).
import { MeshPart, RGBA } from './meshes/meshKit';
import { drawTreeBody, drawTreeTips, drawDots, drawPlate, drawPliers } from './meshes/partMeshes';
import { treeShapes, TreeShape } from './core/trees';
import { easeInOut, lerp } from './LastPrintTween';

export type SupportsLook = {
  trunk: RGBA; tip: RGBA; glow: RGBA; contact: RGBA; mark: RGBA; pliers: RGBA; plate: RGBA;
  dimOpacity: number;
};

type Tree = {
  shape: TreeShape;
  pivot: SceneObject;        // at the footprint: twist / lift happen here
  body: MeshPart;
  tips: MeshPart;
  dots: MeshPart;            // contact points layer
  marks: MeshPart;           // glow briefly after removal
};

const ANIM_S = 1.5;
const LOG = '[LastPrint] supports:';

export class LastPrintSupportsView {
  private trees: Record<string, Tree> = {};
  private plate: MeshPart;
  private pliersRoot: SceneObject;
  private pliers: MeshPart;
  private look: SupportsLook;

  // state pushed by the owner
  private current: string[] = [];
  private removed: string[] = [];
  private supportsVis = 1;   // layer fade 0..1
  private contactsVis = 0;

  // animation
  private animStart = -1;
  private animTrees: string[] = [];
  private markGlowStart = -10;
  private markTrees: string[] = [];
  private sanding = false;   // the finish: every contact mark lit steadily (a sanding map)
  playCount = 0;

  constructor(parent: SceneObject, material: Material | null, look: SupportsLook) {
    this.look = look;
    const shapes = treeShapes();
    this.plate = new MeshPart(parent, 'BuildPlate', material, look.plate, drawPlate(-1.9, 1.9, 2.8));
    for (const s of shapes) {
      const pivot = global.scene.createSceneObject('Tree_' + s.id);
      pivot.setParent(parent);
      pivot.getTransform().setLocalPosition(new vec3(s.foot.x, 0, s.foot.z));
      const back = new vec3(-s.foot.x, 0, -s.foot.z);
      const body = new MeshPart(pivot, 'Trunk', material, look.trunk, drawTreeBody(s), back);
      const tips = new MeshPart(pivot, 'Tips', material, look.tip, drawTreeTips(s), back);
      const dots = new MeshPart(parent, 'Contacts_' + s.id, material, look.contact, drawDots(s.tips, 0.08));
      const marks = new MeshPart(parent, 'Marks_' + s.id, material, look.mark, drawDots(s.tips, 0.07));
      this.trees[s.id] = { shape: s, pivot, body, tips, dots, marks };
    }
    this.pliersRoot = global.scene.createSceneObject('Pliers');
    this.pliersRoot.setParent(parent);
    this.pliers = new MeshPart(this.pliersRoot, 'PliersIcon', material, look.pliers, drawPliers);
    this.pliers.tint(look.pliers, 0);
    this.update();
  }

  treeIds(): string[] { return Object.keys(this.trees); }

  /** The finish: light every contact mark (where a tip touched the part) as a map of what to sand. */
  setSandingMap(on: boolean): void {
    if (on === this.sanding) return;
    this.sanding = on;
    print(`${LOG} sanding map ${on ? 'on' : 'off'}`);
  }
  isSandingMap(): boolean { return this.sanding; }

  /** World centre of all the contact marks (for the label's leader line). */
  marksCentreWorld(): vec3 | null {
    let sum = vec3.zero();
    let n = 0;
    for (const id in this.trees) for (const t of this.trees[id].shape.tips) { sum = sum.add(new vec3(t.x, t.y, t.z)); n++; }
    if (!n) return null;
    const any = this.trees[Object.keys(this.trees)[0]].marks.sceneObject;
    return any.getTransform().getWorldTransform().multiplyPoint(sum.uniformScale(1 / n));
  }

  /** The step state: `current` glows and pulses, `removed` are gone (unless animating out). */
  setState(current: string[], removed: string[]): void {
    this.current = current.slice();
    this.removed = removed.slice();
    // an animation only belongs to the step it was played for
    if (this.animTrees.some(id => this.current.indexOf(id) < 0)) this.stopAnimation();
    for (const id in this.trees) {
      if (this.animTrees.indexOf(id) < 0) this.resetPivot(id);
    }
  }

  setLayerVisibility(supports: number, contacts: number): void {
    this.supportsVis = supports;
    this.contactsVis = contacts;
  }

  /** Plays the removal animation for `ids` (the current step's trees). */
  playRemoval(ids: string[]): void {
    if (!ids.length) return;
    this.animTrees = ids.slice();
    this.animStart = getTime();
    for (const id of ids) this.resetPivot(id);
    this.playCount++;
    print(`${LOG} removal animation for ${ids.join(',')} (play ${this.playCount})`);
  }

  stopAnimation(): void {
    this.animStart = -1;
    const ids = this.animTrees;
    this.animTrees = [];
    for (const id of ids) this.resetPivot(id);
    this.pliers.tint(this.look.pliers, 0);
  }

  isAnimating(): boolean { return this.animStart >= 0; }

  /** World point half-way up a tree's trunk (where a leader line can point). Read-only. */
  trunkWorld(id: string): vec3 | null {
    const t = this.trees[id];
    if (!t) return null;
    return t.pivot.getTransform().getWorldTransform().multiplyPoint(new vec3(0, t.shape.split.y * 0.5, 0));
  }

  /** True once a tree has visibly come off (removed, or its animation has finished). */
  isGone(id: string): boolean {
    if (this.removed.indexOf(id) >= 0) return true;
    return this.animTrees.indexOf(id) >= 0 && this.animStart < 0;
  }

  update(): void {
    const now = getTime();
    const pulse = 0.5 + 0.5 * Math.sin(now * Math.PI * 2 * 0.9);
    // animation timeline
    let fade = 1;      // opacity multiplier for the animating trees
    if (this.animStart >= 0) {
      const t = now - this.animStart;
      const first = this.trees[this.animTrees[0]];
      const grip = new vec3(first.shape.foot.x, 0.3, first.shape.foot.z);
      const tGrip = easeInOut(t / 0.35);
      const tTwist = easeInOut((t - 0.4) / 0.35);
      const tLift = easeInOut((t - 0.8) / 0.45);
      // pliers: come in from the front-right, grip, twist with the tree, lift with it
      const pt = this.pliersRoot.getTransform();
      const from = grip.add(new vec3(1.5, 0.8, 1.5));
      const at = vec3.lerp(from, grip, tGrip).add(new vec3(0, tLift * 1.0, 0));
      pt.setLocalPosition(at);
      const yaw = lerp(-0.6, -0.6 + Math.PI / 2, tTwist);
      pt.setLocalRotation(quat.angleAxis(yaw, vec3.up()));
      const pliersAlpha = t < 1.25 ? Math.min(1, t / 0.2) : Math.max(0, 1 - (t - 1.25) / 0.25);
      this.pliers.tint(this.look.pliers, pliersAlpha);
      for (const id of this.animTrees) {
        const tr = this.trees[id].pivot.getTransform();
        tr.setLocalRotation(quat.angleAxis(tTwist * Math.PI / 2, vec3.up()));
        tr.setLocalPosition(new vec3(this.trees[id].shape.foot.x, tLift * 1.0, this.trees[id].shape.foot.z));
      }
      fade = 1 - tLift;
      if (t >= 1.15 && this.markGlowStart < this.animStart) {
        this.markGlowStart = now;
        this.markTrees = this.animTrees.slice();
      }
      if (t >= ANIM_S) {
        this.animStart = -1;
        this.pliers.tint(this.look.pliers, 0);
        print(`${LOG} removal animation done for ${this.animTrees.join(',')}`);
      }
    }
    const glowT = now - this.markGlowStart;
    const markGlow = glowT < 0 ? 0 : glowT < 0.25 ? glowT / 0.25 : Math.max(0, 1 - (glowT - 0.25) / 0.9);

    const anyStep = this.current.length > 0;
    for (const id in this.trees) {
      const tr = this.trees[id];
      const isRemoved = this.removed.indexOf(id) >= 0;
      const isAnim = this.animTrees.indexOf(id) >= 0;
      const isCurrent = this.current.indexOf(id) >= 0;
      let body = this.look.trunk;
      let op = 1;
      if (isRemoved) op = 0;
      else if (isCurrent) {
        body = this.look.glow;
        op = 0.7 + 0.3 * pulse;
      } else if (anyStep) op = this.look.dimOpacity;
      if (isAnim) op = isRemoved ? 0 : (this.animStart >= 0 ? fade : 0);
      tr.body.tint(body, op * this.supportsVis);
      tr.tips.tint(this.look.tip, (isCurrent && !isAnim ? 0.8 + 0.2 * pulse : 1) * op * this.supportsVis);
      const gone = isRemoved || (isAnim && this.animStart < 0);
      tr.dots.tint(this.look.contact, gone ? 0 : this.contactsVis * (0.75 + 0.25 * pulse));
      const steady = this.sanding ? 0.65 + 0.35 * pulse : 0;
      tr.marks.tint(this.look.mark, Math.max(steady, this.markTrees.indexOf(id) >= 0 ? markGlow : 0));
    }
    this.plate.tint(this.look.plate, Math.max(this.supportsVis, this.contactsVis * 0.5));
  }

  private resetPivot(id: string): void {
    const tr = this.trees[id];
    tr.pivot.getTransform().setLocalPosition(new vec3(tr.shape.foot.x, 0, tr.shape.foot.z));
    tr.pivot.getTransform().setLocalRotation(quat.quatIdentity());
  }
}
