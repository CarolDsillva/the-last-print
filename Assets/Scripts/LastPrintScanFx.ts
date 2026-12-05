// LastPrintScanFx - plain helper (not a component): the "scan your print" moment. A thin cyan scan
// line sweeps down over the model's bounds, then "Print recognised" shows and a glow box locks onto
// the model with a quick flash. A small "Simulated in preview" label stays on screen the whole time
// (this is a stand-in for camera recognition). Under 3 s in total; it never blocks anything (no
// targets, nothing hidden), so it simply auto-continues.
// Used by LastPrintMain (after the pull to centre) and LastPrintFitMain (when Preview & Fit opens).
// Must not: change the model, the guide or the layers.
import { MeshPart, RGBA } from './meshes/meshKit';
import { drawBox } from './meshes/fitMeshes';
import { makeLabel } from './LastPrintTextUI';

const SWEEP_S = 1.2;
const LOCK_S = 1.1;
const FADE_S = 0.4;
const CYAN: RGBA = [0.55, 0.95, 1, 1];

export class LastPrintScanFx {
  private root: SceneObject;
  private line: MeshPart;
  private box: MeshPart;
  private status: Text;
  private note: Text;
  private start = -1;
  private centre = vec3.zero();
  private half = vec3.one();
  private plays = 0;

  constructor(parent: SceneObject, name: string, material: Material | null) {
    this.root = global.scene.createSceneObject(name);
    this.root.setParent(parent);
    this.root.layer = parent.layer; // render with whatever camera layer the mode uses
    this.line = new MeshPart(this.root, name + 'Line', material, CYAN, drawBox(-0.5, -0.02, -0.5, 0.5, 0.02, 0.5));
    this.box = new MeshPart(this.root, name + 'Lock', material, CYAN, boxOutline(1, 1, 1, 0.08));
    this.line.sceneObject.layer = parent.layer;
    this.box.sceneObject.layer = parent.layer;
    const st = global.scene.createSceneObject(name + 'StatusLine');
    st.setParent(this.root);
    st.layer = parent.layer;
    this.status = makeLabel(st, name + 'Status', 14, 1.4, new vec4(0.85, 0.98, 1, 1), 'center', 34);
    const nt = global.scene.createSceneObject(name + 'NoteLine');
    nt.setParent(this.root);
    nt.layer = parent.layer;
    this.note = makeLabel(nt, name + 'Note', 14, 1.0, new vec4(0.85, 0.92, 1, 0.85), 'center', 26);
    this.note.text = 'Simulated in preview';
    this.root.enabled = false;
  }

  /** Plays the scan over a box centred at `centre` (world) with half size `half` (cm). */
  play(centre: vec3, half: vec3): void {
    this.centre = centre;
    this.half = half;
    this.start = getTime();
    this.plays++;
    this.root.enabled = true;
    this.root.getTransform().setWorldPosition(centre);
    this.root.getTransform().setWorldRotation(quat.quatIdentity());
    this.status.text = 'Scanning your print…';
    const lt = this.status.getSceneObject().getParent().getTransform();
    lt.setLocalPosition(new vec3(0, half.y + 1.6, half.z + 0.5));
    this.note.getSceneObject().getParent().getTransform().setLocalPosition(new vec3(0, half.y + 0.5, half.z + 0.5));
    this.box.setDraw(boxOutline(half.x * 1.08, half.y * 1.08, half.z * 1.08, 0.08));
    this.line.setDraw(drawBox(-half.x * 1.15, -0.03, -half.z * 1.15, half.x * 1.15, 0.03, half.z * 1.15));
    this.box.tint(CYAN, 0);
    print(`[LastPrint] scan: start (${this.plays})`);
  }

  isPlaying(): boolean { return this.start >= 0; }
  /** 'sweep' while the line runs, 'lock' once "Print recognised" shows, 'off' when done. */
  phase(): 'off' | 'sweep' | 'lock' {
    if (this.start < 0) return 'off';
    return getTime() - this.start < SWEEP_S ? 'sweep' : 'lock';
  }
  playCount(): number { return this.plays; }

  /** Call every frame. */
  update(): void {
    if (this.start < 0) return;
    const t = getTime() - this.start;
    const h = this.half;
    if (t < SWEEP_S) {
      // the line sweeps from the top of the bounds to the bottom
      const k = t / SWEEP_S;
      const y = h.y * 1.05 - k * h.y * 2.1;
      this.line.sceneObject.getTransform().setLocalPosition(new vec3(0, y, 0));
      this.line.tint(CYAN, 0.9);
      return;
    }
    this.line.tint(CYAN, 0);
    if (t < SWEEP_S + LOCK_S) {
      if (this.status.text !== 'Print recognised') {
        this.status.text = 'Print recognised';
        print('[LastPrint] scan: Print recognised');
      }
      // the lock box flashes on and settles
      const k = (t - SWEEP_S) / LOCK_S;
      this.box.tint(CYAN, k < 0.15 ? k / 0.15 : 1 - 0.6 * (k - 0.15));
      return;
    }
    const f = (t - SWEEP_S - LOCK_S) / FADE_S;
    if (f < 1) {
      this.box.tint(CYAN, 0.4 * (1 - f));
      this.status.textFill.color = new vec4(0.85, 0.98, 1, 1 - f);
      return;
    }
    this.stop();
  }

  stop(): void {
    this.start = -1;
    this.status.textFill.color = new vec4(0.85, 0.98, 1, 1);
    this.root.enabled = false;
  }
}

/** Edges of a box with half sizes hx, hy, hz (cm), bars t thick. */
function boxOutline(hx: number, hy: number, hz: number, t: number): (g: any, c: RGBA) => void {
  return (g, c) => {
    const h = t / 2;
    for (const sy of [-1, 1]) for (const sz of [-1, 1]) g.boxMinMax(-hx, sy * hy - h, sz * hz - h, hx, sy * hy + h, sz * hz + h, c);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.boxMinMax(sx * hx - h, -hy, sz * hz - h, sx * hx + h, hy, sz * hz + h, c);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) g.boxMinMax(sx * hx - h, sy * hy - h, -hz, sx * hx + h, sy * hy + h, hz, c);
  };
}
