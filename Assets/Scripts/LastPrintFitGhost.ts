// LastPrintFitGhost - plain helper (not a component) used by LastPrintFitMain: after a verdict,
// a ghost of the model at true size stands inside the measured niche, in its use position
// (upright, back against the wall), so the answer is spatial, not just a number:
//   fits  -> green ghost with green clearance bars filling the spare gap at each side;
//   tight -> amber ghost with thin amber bars;
//   too wide -> red ghost whose overhanging ends glow red past the niche edges.
// Must not: decide the verdict (core/fitSession does) or touch the live model.
import { MeshPart, RGBA } from './meshes/meshKit';
import { drawBox } from './meshes/fitMeshes';
import { setEmissive } from './LastPrintShelfController';

export type GhostSpec = {
  mesh: RenderMesh;
  edges: RenderMesh | null;
  trueScale: number;        // mesh units -> cm
  baseCentre: vec3;         // mesh-space point at the centre of the model's base
  sizeCm: vec3;             // true size W x H x D (cm)
};

const COLORS: { [k: string]: RGBA } = {
  green: [0.45, 1, 0.62, 1],
  amber: [1, 0.85, 0.42, 1],
  red: [1, 0.42, 0.42, 1],
};

export class LastPrintFitGhost {
  private root: SceneObject;
  private bodyMat: Material | null = null;
  private edgeMat: Material | null = null;
  private bars: MeshPart[] = [];
  private material: Material | null;
  private spec: GhostSpec;

  constructor(parent: SceneObject, name: string, material: Material | null, spec: GhostSpec) {
    this.material = material;
    this.spec = spec;
    this.root = global.scene.createSceneObject(name);
    this.root.setParent(parent);
    const scaled = global.scene.createSceneObject(name + 'Model');
    scaled.setParent(this.root);
    const s = spec.trueScale;
    scaled.getTransform().setLocalScale(new vec3(s, s, s));
    const add = (mesh: RenderMesh, n: string): Material | null => {
      const o = global.scene.createSceneObject(n);
      o.setParent(scaled);
      o.getTransform().setLocalPosition(spec.baseCentre.uniformScale(-1));
      const v = o.createComponent('Component.RenderMeshVisual') as RenderMeshVisual;
      v.mesh = mesh;
      if (!material) return null;
      const m = material.clone();
      m.mainPass.blendMode = BlendMode.Normal;
      m.mainPass.depthWrite = false;
      v.mainMaterial = m;
      return m;
    };
    if (spec.mesh) this.bodyMat = add(spec.mesh, name + 'Body');
    if (spec.edges) this.edgeMat = add(spec.edges, name + 'Edges');
    this.root.enabled = false;
  }

  /** Shows the ghost centred between measured points a and b (world), standing on floor (world). */
  show(a: vec3, b: vec3, floor: vec3, color: string): void {
    const c = COLORS[color];
    if (!c) { this.hide(); return; }
    const W = this.spec.sizeCm.x, H = this.spec.sizeCm.y, D = this.spec.sizeCm.z;
    const gap = Math.abs(b.x - a.x);
    const mid = (a.x + b.x) / 2;
    this.root.getTransform().setWorldPosition(new vec3(mid, floor.y, floor.z + D / 2 + 0.05));
    this.root.getTransform().setWorldRotation(quat.quatIdentity());
    if (this.bodyMat) {
      this.bodyMat.mainPass.baseColor = new vec4(c[0], c[1], c[2], 0.2);
      setEmissive(this.bodyMat, new vec3(c[0] * 0.3, c[1] * 0.3, c[2] * 0.3));
    }
    if (this.edgeMat) {
      this.edgeMat.mainPass.baseColor = new vec4(c[0], c[1], c[2], 0.95);
      setEmissive(this.edgeMat, new vec3(c[0] * 0.6, c[1] * 0.6, c[2] * 0.6));
    }
    for (const p of this.bars) p.sceneObject.destroy();
    this.bars = [];
    const zf = D / 2 + 0.1; // just in front of the ghost
    if (color === 'red') {
      // the overhanging ends, past each niche edge, glow red (at least 4 mm wide so they read)
      const o = Math.max((W - gap) / 2, 0.4);
      for (const s of [-1, 1]) {
        const x0 = s * gap / 2, x1 = s * (gap / 2 + o);
        this.bar(Math.min(x0, x1), 0, -D / 2, Math.max(x0, x1), H, zf, c, 0.75, 'Overhang');
      }
    } else {
      // the spare gap at each side, as a bar from the ghost's end to the niche edge
      const g = Math.max((gap - W) / 2, 0.05);
      for (const s of [-1, 1]) {
        const x0 = s * W / 2, x1 = s * (W / 2 + g);
        this.bar(Math.min(x0, x1), H * 0.35, zf - 0.6, Math.max(x0, x1), H * 0.65, zf, c, 0.9, 'Clearance');
      }
    }
    this.root.enabled = true;
  }

  hide(): void {
    this.root.enabled = false;
  }

  isShown(): boolean { return this.root.enabled; }

  private bar(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: RGBA, a: number, kind: string): void {
    const p = new MeshPart(this.root, this.root.name + kind + this.bars.length, this.material, c, drawBox(x0, y0, z0, x1, y1, z1));
    p.setAlpha(a);
    this.bars.push(p);
  }
}
