// Points, neighbours and polygons for the map-like games.

/** Best-candidate points in the unit square: even, but not a grid. */
export function scatter(r, n, squash = 1.3) {
  const pts = [];
  while (pts.length < n) {
    let best = null; let far = -1;
    for (let k = 0; k < 24; k++) {
      const p = { x: r.next(), y: r.next() };
      const d = Math.min(9, ...pts.map((q) => Math.hypot(q.x - p.x, (q.y - p.y) * squash)));
      if (d > far) { far = d; best = p; }
    }
    pts.push(best);
  }
  return pts;
}

/** Gabriel graph: planar, short edges, no crossings. Returns [i, j, distance]. */
export function gabriel(pts) {
  const edges = [];
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    const mx = (pts[i].x + pts[j].x) / 2; const my = (pts[i].y + pts[j].y) / 2;
    const rad = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y) / 2;
    if (pts.every((q, k) => k === i || k === j || Math.hypot(q.x - mx, q.y - my) >= rad)) edges.push([i, j, rad * 2]);
  }
  return edges;
}

/** Voronoi cells by half-plane clipping. Each cell is a polygon whose edges remember the neighbour they face. */
export function voronoi(pts, box = [-0.09, -0.07, 1.09, 1.07]) {
  const [x0, y0, x1, y1] = box;
  return pts.map((p, i) => {
    let poly = [[x0, y0, -1], [x1, y0, -1], [x1, y1, -1], [x0, y1, -1]]; // [x, y, neighbour across the edge that starts here]
    pts.forEach((q, j) => {
      if (j === i) return;
      const mx = (p.x + q.x) / 2; const my = (p.y + q.y) / 2; const nx = q.x - p.x; const ny = q.y - p.y;
      const side = (v) => (v[0] - mx) * nx + (v[1] - my) * ny;
      const out = [];
      poly.forEach((a, k) => {
        const b = poly[(k + 1) % poly.length]; const sa = side(a); const sb = side(b);
        const cut = () => { const t = sa / (sa - sb); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
        if (sa <= 0) out.push(a);
        if (sa <= 0 && sb > 0) out.push([...cut(), j]);
        if (sa > 0 && sb <= 0) out.push([...cut(), a[2]]);
      });
      poly = out;
    });
    return poly;
  });
}

/** Pairs of cells that share a border longer than min. */
export function borders(cells, min = 0.05) {
  const out = [];
  cells.forEach((poly, i) => poly.forEach((a, k) => {
    const j = a[2]; const b = poly[(k + 1) % poly.length];
    if (j > i && Math.hypot(a[0] - b[0], a[1] - b[1]) > min) out.push([i, j]);
  }));
  return out;
}
