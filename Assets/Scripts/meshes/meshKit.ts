// The Last Print - shared code-authored mesh kit (MeshBuilder, runtime).
// Plain module (no component). Units: cm. Vertex layout: position(3) normal(3) color(4).
// All triangles are CCW from outside (verified by cross product), so default Cull Back is fine.

export type RGBA = [number, number, number, number];

// Theme palette (light/bright for an additive display; nothing dark).
export const PALETTE = {
  twinWhite: [0.9, 0.97, 1.0, 1.0] as RGBA, // bright cool white; translucency comes from the twin opacity (setAlpha), not the palette
  warmGrey: [0.84, 0.82, 0.78, 1.0] as RGBA,
  lightGrey: [0.9, 0.89, 0.87, 1.0] as RGBA,
  plateGrey: [0.78, 0.76, 0.72, 1.0] as RGBA,
  plateBorder: [0.94, 0.93, 0.9, 1.0] as RGBA,
  orange: [1.0, 0.6, 0.15, 1.0] as RGBA, // supports
  red: [1.0, 0.32, 0.26, 1.0] as RGBA, // fragile / too tight / defect
  green: [0.45, 0.95, 0.62, 1.0] as RGBA, // fits
  cyan: [0.45, 0.9, 1.0, 1.0] as RGBA, // accents / measure
  white: [1.0, 1.0, 1.0, 1.0] as RGBA,
};

const STRIDE = 10;

export class Geo {
  v: number[] = [];
  i: number[] = [];

  private get base(): number {
    return this.v.length / STRIDE;
  }

  private quad(p0: number[], p1: number[], p2: number[], p3: number[], n: number[], c: RGBA): void {
    const b = this.base;
    this.v.push(...p0, ...n, ...c, ...p1, ...n, ...c, ...p2, ...n, ...c, ...p3, ...n, ...c);
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }

  /** Axis-aligned box by min/max corners (24 verts, per-face normals). */
  boxMinMax(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: RGBA): void {
    this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0], c); // +X
    this.quad([x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [-1, 0, 0], c); // -X
    this.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0], c); // +Y
    this.quad([x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [0, -1, 0], c); // -Y
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], c); // +Z
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], c); // -Z
  }

  /** Closed cylinder from a to b (cm), radius r. Side faces out, both ends capped. */
  cylinder(a: number[], b: number[], r: number, seg: number, c: RGBA): void {
    const ax = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const len = Math.hypot(ax[0], ax[1], ax[2]) || 1e-6;
    const t = [ax[0] / len, ax[1] / len, ax[2] / len];
    // any perpendicular u, then w = t x u
    const ref = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let u = [t[1] * ref[2] - t[2] * ref[1], t[2] * ref[0] - t[0] * ref[2], t[0] * ref[1] - t[1] * ref[0]];
    const ul = Math.hypot(u[0], u[1], u[2]);
    u = [u[0] / ul, u[1] / ul, u[2] / ul];
    const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    const dir = (k: number) => {
      const ang = (k / seg) * Math.PI * 2;
      return [Math.cos(ang) * u[0] + Math.sin(ang) * w[0], Math.cos(ang) * u[1] + Math.sin(ang) * w[1], Math.cos(ang) * u[2] + Math.sin(ang) * w[2]];
    };
    const b0 = this.base;
    for (let k = 0; k <= seg; k++) {
      const d = dir(k);
      this.v.push(a[0] + r * d[0], a[1] + r * d[1], a[2] + r * d[2], d[0], d[1], d[2], ...c);
      this.v.push(b[0] + r * d[0], b[1] + r * d[1], b[2] + r * d[2], d[0], d[1], d[2], ...c);
    }
    // (a_k, a_k+1, b_k): (w) x (t) = u, i.e. outward
    for (let k = 0; k < seg; k++) {
      const p = b0 + k * 2;
      this.i.push(p, p + 2, p + 1, p + 2, p + 3, p + 1);
    }
    for (const end of [0, 1]) {
      const o = end === 0 ? a : b;
      const n = end === 0 ? [-t[0], -t[1], -t[2]] : t;
      const cI = this.base;
      this.v.push(o[0], o[1], o[2], n[0], n[1], n[2], ...c);
      for (let k = 0; k <= seg; k++) {
        const d = dir(k);
        this.v.push(o[0] + r * d[0], o[1] + r * d[1], o[2] + r * d[2], n[0], n[1], n[2], ...c);
      }
      for (let k = 0; k < seg; k++) {
        if (end === 0) this.i.push(cI, cI + k + 2, cI + k + 1); else this.i.push(cI, cI + k + 1, cI + k + 2);
      }
    }
  }

  /** Appends an indexed mesh (positions/normals in cm), scaled about the origin by s. */
  mesh(positions: number[], normals: number[], indices: number[], c: RGBA, s = 1, offset: number[] = [0, 0, 0]): void {
    const b0 = this.base;
    for (let k = 0; k < positions.length; k += 3) {
      this.v.push(positions[k] * s + offset[0], positions[k + 1] * s + offset[1], positions[k + 2] * s + offset[2],
        normals[k], normals[k + 1], normals[k + 2], ...c);
    }
    for (const i of indices) this.i.push(b0 + i);
  }

  /** UV sphere. Triangles (a,d,b),(d,c,b) are CCW from outside. */
  sphere(cx: number, cy: number, cz: number, r: number, lat: number, lon: number, c: RGBA): void {
    const b0 = this.base;
    for (let a = 0; a <= lat; a++) {
      const th = (a / lat) * Math.PI;
      for (let o = 0; o <= lon; o++) {
        const ph = (o / lon) * Math.PI * 2;
        const nx = Math.sin(th) * Math.cos(ph);
        const ny = Math.cos(th);
        const nz = Math.sin(th) * Math.sin(ph);
        this.v.push(cx + r * nx, cy + r * ny, cz + r * nz, nx, ny, nz, ...c);
      }
    }
    for (let a = 0; a < lat; a++) {
      for (let o = 0; o < lon; o++) {
        const ia = b0 + a * (lon + 1) + o;
        const ib = ia + lon + 1;
        const ic = ib + 1;
        const id = ia + 1;
        this.i.push(ia, id, ib, id, ic, ib);
      }
    }
  }

  /** Thick ring (tube with a hole) whose axis runs along X, centred at (cx,cy,cz). */
  ringX(cx: number, cy: number, cz: number, rOut: number, rIn: number, hx: number, seg: number, c: RGBA): void {
    const x0 = cx - hx;
    const x1 = cx + hx;
    const pt = (r: number, k: number): number[] => {
      const a = (k / seg) * Math.PI * 2;
      return [cy + Math.cos(a) * r, cz + Math.sin(a) * r, Math.cos(a), Math.sin(a)];
    };
    // Outer surface: outward normal. Pattern [bl,tr,br, bl,tl,tr] (verified).
    let b = this.base;
    for (let k = 0; k <= seg; k++) {
      const p = pt(rOut, k);
      this.v.push(x0, p[0], p[1], 0, p[2], p[3], ...c);
      this.v.push(x1, p[0], p[1], 0, p[2], p[3], ...c);
    }
    for (let k = 0; k < seg; k++) {
      const bl = b + k * 2, br = bl + 1, tl = bl + 2, tr = bl + 3;
      this.i.push(bl, tr, br, bl, tl, tr);
    }
    // Inner surface: normal toward axis, reversed winding.
    b = this.base;
    for (let k = 0; k <= seg; k++) {
      const p = pt(rIn, k);
      this.v.push(x0, p[0], p[1], 0, -p[2], -p[3], ...c);
      this.v.push(x1, p[0], p[1], 0, -p[2], -p[3], ...c);
    }
    for (let k = 0; k < seg; k++) {
      const bl = b + k * 2, br = bl + 1, tl = bl + 2, tr = bl + 3;
      this.i.push(bl, br, tr, bl, tr, tl);
    }
    // Annular caps. -X: (n_i, o_i+1, o_i), (n_i, n_i+1, o_i+1). +X reversed.
    for (const side of [-1, 1]) {
      const x = side < 0 ? x0 : x1;
      b = this.base;
      for (let k = 0; k <= seg; k++) {
        const o = pt(rOut, k);
        const n = pt(rIn, k);
        this.v.push(x, o[0], o[1], side, 0, 0, ...c);
        this.v.push(x, n[0], n[1], side, 0, 0, ...c);
      }
      for (let k = 0; k < seg; k++) {
        const oi = b + k * 2, ni = oi + 1, oj = oi + 2, nj = oi + 3;
        if (side < 0) this.i.push(ni, oj, oi, ni, nj, oj);
        else this.i.push(ni, oi, oj, ni, oj, nj);
      }
    }
  }
}

export function buildMesh(g: Geo): RenderMesh {
  const b = new MeshBuilder([
    { name: 'position', components: 3 },
    { name: 'normal', components: 3, normalized: true },
    { name: 'color', components: 4 },
  ]);
  b.topology = MeshTopology.Triangles;
  b.indexType = MeshIndexType.UInt16;
  b.appendVerticesInterleaved(g.v);
  b.appendIndices(g.i);
  b.updateMesh();
  return b.getMesh();
}

export type DrawFn = (g: Geo, c: RGBA) => void;

/**
 * One recolorable / fadeable sub-mesh living on its own child SceneObject.
 * Colour is applied twice so it works with any material: per-vertex colour AND the part's own
 * cloned material `mainPass.baseColor` (SimplePBR / Unlit presets ignore vertex colour).
 * Alpha < 1 switches the cloned pass to Normal blending with depthWrite off.
 * If the host SceneObject carries a large local scale (e.g. a GLB prefab root at 100x), the part
 * counter-scales itself so geometry stays in true cm.
 */
export class MeshPart {
  readonly sceneObject: SceneObject;
  readonly visual: RenderMeshVisual;
  private draw: DrawFn;
  private color: RGBA;
  private alpha = 1;
  private mat: Material | null = null;
  private comp = 1; // 1 / host local scale
  private extraScale: vec3 = vec3.one();

  constructor(parent: SceneObject, name: string, material: Material | null, color: RGBA, draw: DrawFn,
              localPos?: vec3) {
    this.sceneObject = global.scene.createSceneObject(name);
    this.sceneObject.setParent(parent);
    const hostScale = parent.getTransform().getLocalScale();
    const s = Math.max(Math.abs(hostScale.x), Math.abs(hostScale.y), Math.abs(hostScale.z));
    this.comp = s > 5 ? 1 / s : 1; // only compensate the GLB 100x import scale, not small wrapper scales
    const t = this.sceneObject.getTransform();
    t.setLocalPosition((localPos ?? vec3.zero()).uniformScale(this.comp));
    t.setLocalRotation(quat.quatIdentity());
    this.applyScale();
    this.visual = this.sceneObject.createComponent('Component.RenderMeshVisual') as RenderMeshVisual;
    if (material) {
      this.mat = material.clone();
      this.visual.mainMaterial = this.mat;
    }
    this.draw = draw;
    this.color = color;
    this.rebuild();
  }

  /** Extra local scale on top of the host compensation (used for fade/shrink). */
  setExtraScale(s: vec3): void {
    this.extraScale = s;
    this.applyScale();
  }

  private applyScale(): void {
    this.sceneObject.getTransform().setLocalScale(this.extraScale.uniformScale(this.comp));
  }

  getColor(): RGBA {
    return [this.color[0], this.color[1], this.color[2], this.color[3]];
  }

  setColor(c: RGBA): void {
    this.color = c;
    this.rebuild();
  }

  /** Multiplies the base colour alpha (0..1). */
  setAlpha(a: number): void {
    this.alpha = Math.max(0, Math.min(1, a));
    this.rebuild();
  }

  /**
   * Per-frame colour / opacity without rebuilding the mesh: sets the cloned pass baseColor only.
   * Opacity 0 disables the visual. Use for pulses and fades.
   */
  tint(c: RGBA, opacity: number): void {
    const a = Math.max(0, Math.min(1, opacity)) * c[3];
    this.visual.enabled = a > 0.003;
    if (!this.mat) return;
    const pass = this.mat.mainPass;
    pass.baseColor = new vec4(c[0], c[1], c[2], a);
    if (a < 0.999) {
      pass.blendMode = BlendMode.Normal;
      pass.depthWrite = false;
    }
  }

  setDraw(draw: DrawFn): void {
    this.draw = draw;
    this.rebuild();
  }

  rebuild(): void {
    const c: RGBA = [this.color[0], this.color[1], this.color[2], this.color[3] * this.alpha];
    const g = new Geo();
    // Alpha lives on the pass baseColor only; vertex colours stay opaque so it is not applied twice.
    this.draw(g, [c[0], c[1], c[2], 1]);
    this.visual.mesh = buildMesh(g);
    if (this.mat) {
      const pass = this.mat.mainPass;
      pass.baseColor = new vec4(c[0], c[1], c[2], c[3]);
      if (c[3] < 0.999) {
        pass.blendMode = BlendMode.Normal;
        pass.depthWrite = false;
      }
    }
  }
}

/**
 * Disables every RenderMeshVisual on `root` and its descendants except those owned by `keep`.
 * Used to hide the proxy GLB placeholder instance when a code-authored mesh is attached to it.
 */
export function hideForeignVisuals(root: SceneObject, keep: RenderMeshVisual[]): number {
  let hidden = 0;
  const visit = (so: SceneObject): void => {
    const vis = so.getComponents('Component.RenderMeshVisual') as RenderMeshVisual[];
    for (const v of vis) {
      if (keep.indexOf(v) < 0 && v.enabled) {
        v.enabled = false;
        hidden++;
      }
    }
    for (let k = 0; k < so.getChildrenCount(); k++) visit(so.getChild(k));
  };
  visit(root);
  return hidden;
}

export function namedColor(name: string): RGBA | null {
  switch (name) {
    case 'red': return PALETTE.red;
    case 'green': return PALETTE.green;
    case 'white': return PALETTE.white;
    case 'orange': return PALETTE.orange;
    case 'cyan': return PALETTE.cyan;
    default: return null;
  }
}
