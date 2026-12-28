import { inside, toSegment } from './trails.js';

// What the trail view needs to know about the ground: where the trails, roads,
// water and trees are. Meters again: x is east, y is south.
const CELL = 60;
const BLOCK = 45;
const TREE_GAP = 4.5;
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

const ROADS = { motorway: 22, trunk: 16, primary: 14, secondary: 12, tertiary: 10, minor: 8, service: 5 };
export const isPaved = (p) => p.surface === 'paved' || (!p.surface && p.subclass === 'cycleway');
export const pathWidth = (p) => (isPaved(p) ? 3.2 : 2.2);

/** Adds points so no step is longer than 5 meters. */
export function refine(pts, most = 5) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(gap(a, b) / most));
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

const boxOf = (pts) => pts.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [Infinity, Infinity, -Infinity, -Infinity]);
const inBox = (b, p, r = 0) => p[0] >= b[0] - r && p[0] <= b[2] + r && p[1] >= b[1] - r && p[1] <= b[3] + r;

/** The same spot always gets the same tree. */
function chance(i, j, n) {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(n, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function buildWorld({ paths, roads, rivers, waters, woods, parks }) {
  const line = (kind, width) => (l) => ({ kind, width: width(l), paved: isPaved(l), pts: refine(l.pts), box: boxOf(l.pts) });
  const lines = [
    ...rivers.map((pts) => line('river', () => 7)({ pts })),
    ...roads.map(line('road', (l) => ROADS[l.class] || 6)),
    ...paths.map(line('path', pathWidth)),
  ];
  const areas = (list) => list.map((a) => ({ rings: a.rings, box: boxOf(a.rings.flat()) }));
  const water = areas(waters), wood = areas(woods), park = areas(parks);
  const within = (list, p) => list.some((a) => inBox(a.box, p) && inside(p, a.rings));

  const cells = new Map();
  lines.forEach((l) => {
    for (let i = 1; i < l.pts.length; i++) {
      const a = l.pts[i - 1], b = l.pts[i], seen = new Set();
      for (const p of [a, b]) seen.add(`${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`);
      seen.forEach((k) => { if (!cells.has(k)) cells.set(k, []); cells.get(k).push([l, a, b]); });
    }
  });
  const around = (p) => {
    const i = Math.floor(p[0] / CELL), j = Math.floor(p[1] / CELL), out = [];
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) out.push(...(cells.get(`${a},${b}`) || []));
    return out;
  };

  /** Closest trail within reach: where on it, how far away and which way it runs. */
  const nearestPath = (p, reach) => {
    let best = null;
    for (const [l, a, b] of around(p)) {
      if (l.kind !== 'path') continue;
      const [d, t] = toSegment(p, a, b);
      if (d <= reach && (!best || d < best.distance)) {
        best = { distance: d, at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], along: (Math.atan2(b[0] - a[0], a[1] - b[1]) * 180) / Math.PI };
      }
    }
    return best;
  };

  const blocks = new Map();
  const treesIn = (bi, bj) => {
    const key = `${bi},${bj}`;
    if (blocks.has(key)) return blocks.get(key);
    const near = around([(bi + 0.5) * BLOCK, (bj + 0.5) * BLOCK]);
    const list = [], n = Math.round(BLOCK / TREE_GAP);
    for (let i = bi * n; i < (bi + 1) * n; i++) for (let j = bj * n; j < (bj + 1) * n; j++) {
      const p = [(i + 0.15 + chance(i, j, 1) * 0.7) * TREE_GAP, (j + 0.15 + chance(i, j, 2) * 0.7) * TREE_GAP];
      let toPath = Infinity, clear = true;
      for (const [l, a, b] of near) {
        const d = toSegment(p, a, b)[0];
        if (d < l.width / 2 + (l.kind === 'path' ? 1.7 : 3)) { clear = false; break; }
        if (l.kind === 'path') toPath = Math.min(toPath, d);
      }
      if (!clear || within(water, p)) continue;
      // Rough guess at trees: thick in mapped woods, lighter in parkland, a few beside any other trail.
      const thick = within(wood, p) ? 0.85 : within(park, p) ? (toPath < 16 ? 0.75 : 0.5) : toPath < 12 ? 0.4 : 0;
      if (chance(i, j, 3) < thick) list.push([p[0], p[1], 4 + chance(i, j, 4) * 3.2, chance(i, j, 5) < 0.4 ? 0 : 1]);
    }
    blocks.set(key, list);
    if (blocks.size > 400) blocks.delete(blocks.keys().next().value);
    return list;
  };

  return {
    nearestPath,
    linesNear: (p, r) => lines.filter((l) => inBox(l.box, p, r)),
    waterNear: (p, r) => water.filter((a) => inBox(a.box, p, r)),
    treesNear(p, r) {
      const out = [];
      for (let i = Math.floor((p[0] - r) / BLOCK); i <= Math.floor((p[0] + r) / BLOCK); i++) {
        for (let j = Math.floor((p[1] - r) / BLOCK); j <= Math.floor((p[1] + r) / BLOCK); j++) out.push(...treesIn(i, j));
      }
      return out;
    },
  };
}
