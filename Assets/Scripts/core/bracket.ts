// Demo wall bracket geometry, shared by the lens mesh and checked against the exported STL.
// Same box layout as tools/genDemoStl.mjs. STL is mm with z up and y = out from the wall;
// lens is cm with y up and z = out from the wall (toward the user). Origin: base centre of the
// back face, matching DEMO_SUPPORTS print-local cm.
export type BoxMm = { x0: number; x1: number; yOut0: number; yOut1: number; z0: number; z1: number };
export type BoxCm = { min: [number, number, number]; max: [number, number, number]; part: 'body' | 'hook' };

export const BRACKET_BOXES_MM: { box: BoxMm; part: 'body' | 'hook' }[] = [
  { box: { x0: -30, x1: 30, yOut0: 0, yOut1: 4, z0: 0, z1: 72 }, part: 'body' },   // back plate
  { box: { x0: -30, x1: 30, yOut0: 4, yOut1: 28, z0: 52, z1: 56 }, part: 'body' }, // top lip (overhang)
  { box: { x0: -30, x1: 30, yOut0: 4, yOut1: 10, z0: 46, z1: 52 }, part: 'body' }, // lip gusset
  { box: { x0: -3, x1: 3, yOut0: 4, yOut1: 22, z0: 14, z1: 17 }, part: 'hook' },   // hook arm 6 x 3 mm
  { box: { x0: -3, x1: 3, yOut0: 19, yOut1: 22, z0: 17, z1: 24 }, part: 'hook' },  // hook tip
  { box: { x0: -6, x1: 6, yOut0: 0, yOut1: 4, z0: 10, z1: 20 }, part: 'body' },    // hook root pad
];

/** Boxes in lens print-local cm (x, y up, z out from the wall). */
export function bracketBoxesCm(): BoxCm[] {
  return BRACKET_BOXES_MM.map(({ box: b, part }) => ({
    min: [b.x0 / 10, b.z0 / 10, b.yOut0 / 10],
    max: [b.x1 / 10, b.z1 / 10, b.yOut1 / 10],
    part,
  }));
}

/** Overall bounds in mm as {w, h, d}. */
export function bracketSizeMm(): { w: number; h: number; d: number } {
  const bs = BRACKET_BOXES_MM.map(b => b.box);
  const span = (lo: number[], hi: number[]) => Math.max(...hi) - Math.min(...lo);
  return {
    w: span(bs.map(b => b.x0), bs.map(b => b.x1)),
    h: span(bs.map(b => b.z0), bs.map(b => b.z1)),
    d: span(bs.map(b => b.yOut0), bs.map(b => b.yOut1)),
  };
}

/** A support column stands on the build plate: from y = 0 up to 2 × its centre height (cm). */
export function supportColumnCm(pos: { x: number; y: number; z: number }, widthCm: number):
  { min: [number, number, number]; max: [number, number, number] } {
  const h = widthCm / 2;
  return { min: [pos.x - h, 0, pos.z - h], max: [pos.x + h, pos.y * 2, pos.z + h] };
}
