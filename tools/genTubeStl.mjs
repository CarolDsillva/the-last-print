// Generates exports/curved_tube.stl (ASCII, millimetres, Z up for slicers) from the same geometry the
// Lens draws (Assets/Scripts/core/tube.ts), so the printable file and the hologram are one shape.
// Run: npm run stl
// Lens print-local cm (x right, y up, z toward viewer) -> STL mm (x, -z, y): a proper rotation, so
// the outward winding is kept. Slicers drop the part onto the bed; add tree supports in the slicer.
import { writeFileSync, mkdirSync } from 'node:fs';
import { tubeMesh } from '../Assets/Scripts/core/tube.ts';

export function tubeStl(segments = 72, sides = 32) {
  const m = tubeMesh(segments, sides);
  const P = (i) => [m.positions[i * 3] * 10, -m.positions[i * 3 + 2] * 10, m.positions[i * 3 + 1] * 10];
  const f = (n) => (Math.abs(n) < 5e-7 ? 0 : n).toFixed(6);
  const lines = ['solid curved_tube'];
  for (let t = 0; t < m.indices.length; t += 3) {
    const [a, b, c] = [P(m.indices[t]), P(m.indices[t + 1]), P(m.indices[t + 2])];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    lines.push(`  facet normal ${f(n[0] / l)} ${f(n[1] / l)} ${f(n[2] / l)}`, '    outer loop');
    for (const p of [a, b, c]) lines.push(`      vertex ${f(p[0])} ${f(p[1])} ${f(p[2])}`);
    lines.push('    endloop', '  endfacet');
  }
  lines.push('endsolid curved_tube');
  return lines.join('\n') + '\n';
}

if (process.argv[1] && process.argv[1].endsWith('genTubeStl.mjs')) {
  mkdirSync(new URL('../exports/', import.meta.url), { recursive: true });
  writeFileSync(new URL('../exports/curved_tube.stl', import.meta.url), tubeStl());
  console.log('wrote exports/curved_tube.stl');
}
