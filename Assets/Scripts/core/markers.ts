// Support markers: fan numbered markers out around a small part so they never overlap.
// Pure TypeScript. Positions are print-local cm in the x/y plane facing the user.
export type P2 = { x: number; y: number };

/**
 * Places one marker per point on a circle of `radius` around `centre`, at the point's own angle,
 * then pushes neighbours apart until every pair is at least `minGap` apart along the circle.
 * Returns marker positions in input order.
 */
export function fanMarkers(points: P2[], centre: P2, radius: number, minGap: number): P2[] {
  const n = points.length;
  if (n === 0) return [];
  const minAng = Math.min((2 * Math.PI) / n, 2 * Math.asin(Math.min(1, minGap / (2 * radius))));
  const items = points.map((p, i) => {
    const dx = p.x - centre.x;
    const dy = p.y - centre.y;
    const a = dx === 0 && dy === 0 ? Math.PI / 2 : Math.atan2(dy, dx);
    return { i, a };
  });
  items.sort((p, q) => p.a - q.a || p.i - q.i);
  // relax a few times: forward pass then backward pass keep order and spacing
  for (let it = 0; it < 50; it++) {
    let moved = false;
    for (let k = 1; k < n; k++) {
      const need = items[k - 1].a + minAng - items[k].a;
      if (need > 1e-9) { items[k - 1].a -= need / 2; items[k].a += need / 2; moved = true; }
    }
    if (n > 1) {
      const wrap = items[0].a + 2 * Math.PI - items[n - 1].a;
      if (minAng - wrap > 1e-9) { const d = (minAng - wrap) / 2; items[n - 1].a -= d; items[0].a += d; moved = true; }
    }
    if (!moved) break;
  }
  const out: P2[] = new Array(n);
  for (const it of items) out[it.i] = { x: centre.x + radius * Math.cos(it.a), y: centre.y + radius * Math.sin(it.a) };
  return out;
}
