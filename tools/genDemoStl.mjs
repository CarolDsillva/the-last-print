// Generates exports/demo_wall_bracket.stl (millimetres, Z up for slicers).
// Wall bracket 60 x 72 x 28 mm: back plate, top lip (overhang -> supports), thin hook (fragile).
// Lens-space mapping: lens x = x, lens y (up) = z here, lens z (out from wall) = y here.
import { writeFileSync } from 'node:fs';

// Boxes as [x0, x1, yOut0, yOut1, z0, z1] in mm. yOut = distance out from the wall, z = height.
const boxes = [
  [-30, 30, 0, 4, 0, 72],     // back plate
  [-30, 30, 4, 28, 52, 56],   // top lip / shelf (overhang)
  [-30, 30, 4, 10, 46, 52],   // lip gusset under the shelf (sturdy)
  [-3, 3, 4, 22, 14, 17],     // hook arm, 6 x 3 mm (thin)
  [-3, 3, 19, 22, 17, 24],    // hook tip, turned up (delicate)
  [-6, 6, 0, 4, 10, 20],      // hook root pad on the plate
];

const tri = [];
for (const [x0, x1, y0, y1, z0, z1] of boxes) {
  const v = (i) => [i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0];
  // faces as quads of corner indices, CCW from outside
  const quads = [
    [[0, 2, 3, 1], [0, 0, -1]], [[4, 5, 7, 6], [0, 0, 1]],
    [[0, 1, 5, 4], [0, -1, 0]], [[2, 6, 7, 3], [0, 1, 0]],
    [[0, 4, 6, 2], [-1, 0, 0]], [[1, 3, 7, 5], [1, 0, 0]],
  ];
  for (const [[a, b, c, d], n] of quads) {
    tri.push([n, v(a), v(b), v(c)], [n, v(a), v(c), v(d)]);
  }
}
const f = (p) => p.map((n) => n.toFixed(3)).join(' ');
let out = 'solid demo_wall_bracket\n';
for (const [n, a, b, c] of tri) {
  out += ` facet normal ${f(n)}\n  outer loop\n   vertex ${f(a)}\n   vertex ${f(b)}\n   vertex ${f(c)}\n  endloop\n endfacet\n`;
}
out += 'endsolid demo_wall_bracket\n';
writeFileSync(new URL('../exports/demo_wall_bracket.stl', import.meta.url), out);
console.log(`wrote ${tri.length} triangles`);
