import { VectorTile } from '@mapbox/vector-tile';
import Pbf from 'pbf';
import { AREA } from './area';
import { tilesFor } from './geo';
import { mapData } from './tiles';
import { buildWorld } from './world';
import { buildStretches, endPoints, inside, nearestOn, samples } from './trails';

const Z = 14;
const SIZE = 4096;
const WORLD = SIZE * 2 ** Z;
const METERS = (40075017 / WORLD) * Math.cos((AREA.center[1] * Math.PI) / 180);
const [OX, OY] = [Math.floor(((AREA.center[0] + 180) / 360) * 2 ** Z), 0];

export function toMeters([lng, lat]) {
  const y = (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2;
  return [((lng + 180) / 360 * WORLD - OX * SIZE) * METERS, (y * WORLD - OY) * METERS];
}
export function toLngLat([x, y]) {
  const v = (y / METERS + OY) / WORLD;
  return [((x / METERS + OX * SIZE) / WORLD) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - 2 * v))) * 180) / Math.PI];
}

const toTile = (lngLat) => {
  const [x, y] = toMeters(lngLat);
  return [Math.floor(x / METERS / SIZE + OX), Math.floor((y / METERS + OY) / SIZE)];
};

/** Map tiles overlap a little, so trim each line to its own tile. */
function trim(line) {
  const out = [];
  let now = null;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], dx = b.x - a.x, dy = b.y - a.y;
    let t0 = 0, t1 = 1, ok = true;
    for (const [p, q] of [[-dx, a.x], [dx, SIZE - a.x], [-dy, a.y], [dy, SIZE - a.y]]) {
      if (p === 0) { if (q < 0) ok = false; } else if (p < 0) t0 = Math.max(t0, q / p); else t1 = Math.min(t1, q / p);
    }
    if (!ok || t0 >= t1) { now = null; continue; }
    const at = (t) => [a.x + dx * t, a.y + dy * t];
    if (!now || t0 > 0) { now = [at(t0)]; out.push(now); }
    now.push(at(t1));
    if (t1 < 1) now = null;
  }
  return out;
}

async function load() {
  const paths = [], names = [], rivers = [], woods = [], roads = [], waters = [], parks = [];
  await Promise.all(tilesFor(AREA.save, Z, Z).map(async ([, tx, ty]) => {
    const data = await mapData(`tile/${Z}/${tx}/${ty}`);
    if (!data.byteLength) return;
    const { layers } = new VectorTile(new Pbf(new Uint8Array(data)));
    const each = (name, fn) => {
      const layer = layers[name];
      for (let i = 0; layer && i < layer.length; i++) {
        const f = layer.feature(i), k = SIZE / layer.extent;
        fn(f, () => f.loadGeometry().map((r) => r.map((p) => ({ x: p.x * k, y: p.y * k }))));
      }
    };
    const place = ([x, y]) => [((tx - OX) * SIZE + x) * METERS, (ty * SIZE + y - OY) * METERS];
    const lines = (shape) => shape.flatMap(trim).map((l) => l.map(place));
    each('transportation', (f, shape) => {
      if (f.type === 2 && ['path', 'track'].includes(f.properties.class) && f.properties.subclass !== 'platform') lines(shape()).forEach((pts) => paths.push({ ...f.properties, name: undefined, pts }));
    });
    each('transportation', (f, shape) => {
      if (f.type === 2 && ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service'].includes(f.properties.class)) lines(shape()).forEach((pts) => roads.push({ class: f.properties.class, pts }));
    });
    const rings = (shape) => shape.map((r) => r.map((p) => place([p.x, p.y])));
    each('water', (f, shape) => { if (f.type === 3) waters.push({ rings: rings(shape()) }); });
    each('park', (f, shape) => { if (f.type === 3) parks.push({ rings: rings(shape()) }); });
    each('transportation_name', (f, shape) => {
      const { name, class: kind } = f.properties;
      if (f.type === 2 && name && ['path', 'track'].includes(kind)) lines(shape()).forEach((pts) => names.push({ name, pts }));
    });
    each('waterway', (f, shape) => {
      if (f.type === 2 && f.properties.class === 'river') lines(shape()).forEach((pts) => rivers.push(pts));
    });
    each('landcover', (f, shape) => {
      if (f.type === 3 && f.properties.class === 'wood') woods.push({ tile: [tx, ty], rings: shape().map((r) => r.map((p) => place([p.x, p.y]))) });
    });
  }));

  const [w, s, e, n] = AREA.view;
  const [x0, y0] = toMeters([w, n]), [x1, y1] = toMeters([e, s]);
  const local = paths.filter((l) => l.pts.some(([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1));
  local.forEach((l) => {
    const probe = samples(l.pts, 25);
    // Trails can run side by side, so take the name that sits closest along the way.
    const scores = new Map();
    for (const p of probe) {
      let best = null, close = 4;
      for (const nm of names) { const d = nearestOn(nm.pts, p); if (d < close) { close = d; best = nm.name; } }
      if (best) scores.set(best, (scores.get(best) || 0) + 1);
    }
    const [top] = [...scores].sort((a, b) => b[1] - a[1]);
    if (top && top[1] > probe.length / 2) l.name = top[0];
  });
  // Paths we left out still tell us where a trail carries on past the area.
  const keep = new Set(local);
  const outside = paths.filter((l) => !keep.has(l));
  const [w2, s2, e2, n2] = AREA.save;
  const box = [toTile([w2, n2]), toTile([e2, s2])];
  const atEdge = (p) => {
    const x = p[0] / METERS / SIZE + OX, y = (p[1] / METERS + OY) / SIZE, near = 3 / METERS / SIZE;
    return x < box[0][0] + near || x > box[1][0] + 1 - near || y < box[0][1] + near || y > box[1][1] + 1 - near;
  };
  const stretches = buildStretches(local).map((t, id) => {
    const goesOn = [t.pts[0], t.pts[t.pts.length - 1]].map((p, i) => t.stops[i] && (atEdge(p) || outside.some((l) => nearestOn(l.pts, p) < 3)));
    const probe = samples(t.pts, 15);
    const away = probe.map((p) => Math.min(Infinity, ...rivers.map((r) => nearestOn(r, p))));
    const wet = rivers.some((r) => t.pts.some((p, i) => i && r.some((q, j) => {
      if (!j) return false;
      const a = t.pts[i - 1], c = r[j - 1];
      const side = (u, v, m) => (v[0] - u[0]) * (m[1] - u[1]) - (v[1] - u[1]) * (m[0] - u[0]);
      return side(a, p, c) * side(a, p, q) < 0 && side(c, q, a) * side(c, q, p) < 0;
    })));
    const inWoods = probe.filter((p) => {
      const tile = [Math.floor(p[0] / METERS / SIZE) + OX, Math.floor((p[1] / METERS + OY) / SIZE)];
      return woods.some((g) => g.tile[0] === tile[0] && g.tile[1] === tile[1] && inside(p, g.rings));
    });
    return {
      ...t, goesOn, id, crosses: wet, toRiver: Math.min(...away),
      beside: away.filter((d) => d < 60).length / probe.length,
      wooded: inWoods.length / probe.length,
      line: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: t.pts.map(toLngLat) } },
    };
  });
  return { stretches, world: buildWorld({ paths, roads, rivers, waters, woods, parks }) };
}

let trails;
/** Stretches and ground, worked out once, from saved map data when there is some. */
export function getTrails() {
  trails ||= load().catch((e) => { trails = undefined; throw e; });
  return trails;
}

export function trailNear(list, lngLat, reach) {
  const p = toMeters(lngLat);
  let best = null, close = reach;
  for (const t of list) {
    const d = nearestOn(t.pts, p);
    if (d < close) { close = d; best = t; }
  }
  return best;
}
const point = (p) => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: toLngLat(p) } });

/** Small circles for every start and end on the map. */
export const allEnds = (list) => ({ type: 'FeatureCollection', features: endPoints(list).map((p) => point(p)) });

/** The matching circles at both ends of the chosen stretch. A loop has one. */
export function pickedEnds(t) {
  const ends = t.loop ? [t.pts[0]] : [t.pts[0], t.pts[t.pts.length - 1]];
  return { type: 'FeatureCollection', features: ends.map((p) => point(p)) };
}

export const metersTo = (trail, lngLat) => nearestOn(trail.pts, toMeters(lngLat));
