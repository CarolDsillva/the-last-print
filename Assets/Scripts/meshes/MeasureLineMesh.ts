// The Last Print - thin cyan line joining two MeasurePoint objects (rebuilt each frame).
// Optional helper for the measure interaction; attach to any SceneObject at the scene root level
// (geometry is written in world space, so keep this object at identity world transform).
import { MeshPart, PALETTE } from './meshKit';

@component
export class MeasureLineMesh extends BaseScriptComponent {
  @input material: Material;
  @input @allowUndefined pointA: SceneObject;
  @input @allowUndefined pointB: SceneObject;
  @input @hint('Line thickness in cm') thickness: number = 0.15;

  private line: MeshPart;
  private a: vec3 = vec3.zero();
  private b: vec3 = vec3.zero();

  onAwake(): void {
    this.line = new MeshPart(this.sceneObject, 'MeasureLine', this.material ?? null, PALETTE.cyan, (g, c) => {
      // Axis-aligned-friendly segment: thin box along the A->B direction, built from a local frame.
      const d = this.b.sub(this.a);
      const len = d.length;
      if (len < 1e-4) return;
      const f = d.uniformScale(1 / len);
      const up = Math.abs(f.y) > 0.95 ? new vec3(1, 0, 0) : new vec3(0, 1, 0);
      const s = f.cross(up).normalize().uniformScale(this.thickness / 2);
      const u = s.cross(f).normalize().uniformScale(this.thickness / 2);
      const P = (p: vec3, ss: number, uu: number): number[] => {
        const q = p.add(s.uniformScale(ss)).add(u.uniformScale(uu));
        return [q.x, q.y, q.z];
      };
      // 4 long side quads (normals +-s, +-u); ends are too small to matter.
      const sides: [number, number, number, number, vec3][] = [
        [1, -1, 1, 1, s], [1, 1, -1, 1, u], [-1, 1, -1, -1, s.uniformScale(-1)], [-1, -1, 1, -1, u.uniformScale(-1)],
      ];
      for (const [s0, u0, s1, u1, n] of sides) {
        const nn = n.normalize();
        const base = g.v.length / 10;
        const pts = [P(this.a, s0, u0), P(this.a, s1, u1), P(this.b, s1, u1), P(this.b, s0, u0)];
        for (const p of pts) g.v.push(p[0], p[1], p[2], nn.x, nn.y, nn.z, ...c);
        // Ensure CCW from outside: flip if the face normal disagrees with nn.
        const e1 = new vec3(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]);
        const e2 = new vec3(pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]);
        if (e1.cross(e2).dot(nn) >= 0) g.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
        else g.i.push(base, base + 2, base + 1, base, base + 3, base + 2);
      }
    });
    this.createEvent('UpdateEvent').bind(() => this.refresh());
  }

  setPoints(a: SceneObject, b: SceneObject): void {
    this.pointA = a;
    this.pointB = b;
    this.refresh();
  }

  setVisible(on: boolean): void {
    this.line.sceneObject.enabled = on;
  }

  /** Distance between the points in cm (world space). */
  getLengthCm(): number {
    return this.b.distance(this.a);
  }

  private refresh(): void {
    if (!this.pointA || !this.pointB) return;
    const a = this.pointA.getTransform().getWorldPosition();
    const b = this.pointB.getTransform().getWorldPosition();
    if (a.distance(this.a) < 1e-4 && b.distance(this.b) < 1e-4) return;
    this.a = a;
    this.b = b;
    this.line.rebuild();
  }
}
