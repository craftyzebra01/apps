import { AREA } from './area.js';
import { wind } from './geo.js';

// Turns the map's loose path lines into stretches of trail that run from one
// fork to the next. Everything here works in meters: x is east, y is south.
const SNAP = 2.5;
const CELL = 60;
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Nearest point to p on the segment a-b, as [distance, how far along 0..1]. */
export function toSegment(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len)) : 0;
  return [Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy), t];
}

function crossing(a, b, c, d) {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1];
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den;
  const u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null;
}

/** Finds nearby segments quickly by sorting them into squares. */
function segmentGrid(lines) {
  const cells = new Map();
  const each = (x0, y0, x1, y1, fn) => {
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) {
      for (let j = Math.floor(y0 / CELL); j <= Math.floor(y1 / CELL); j++) fn(`${i},${j}`);
    }
  };
  lines.forEach((l, li) => {
    for (let s = 0; s < l.pts.length - 1; s++) {
      const a = l.pts[s], b = l.pts[s + 1];
      each(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), (k) => {
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push([li, s]);
      });
    }
  });
  return (a, b, reach) => {
    const found = new Map();
    each(Math.min(a[0], b[0]) - reach, Math.min(a[1], b[1]) - reach, Math.max(a[0], b[0]) + reach, Math.max(a[1], b[1]) + reach,
      (k) => (cells.get(k) || []).forEach((hit) => found.set(hit.join(), hit)));
    return [...found.values()];
  };
}

const kindOf = (p) => [p.name || '', p.surface || '', p.subclass || '', p.bicycle || '', p.horse || '', p.foot || ''].join('|');

export function buildStretches(input) {
  const lines = input.filter((l) => l.pts.length > 1);
  const near = segmentGrid(lines);
  const cuts = lines.map(() => []);
  const cut = (li, s, t) => {
    const l = lines[li], a = l.pts[s], b = l.pts[s + 1];
    const at = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    if (gap(at, l.pts[0]) > SNAP && gap(at, l.pts[l.pts.length - 1]) > SNAP) cuts[li].push({ pos: s + t, at });
  };
  lines.forEach((l, li) => {
    for (const end of [l.pts[0], l.pts[l.pts.length - 1]]) {
      const best = new Map();
      for (const [oi, s] of near(end, end, SNAP)) {
        const [d, t] = toSegment(end, lines[oi].pts[s], lines[oi].pts[s + 1]);
        if (d <= SNAP && (!best.has(oi) || best.get(oi)[0] > d)) best.set(oi, [d, s, t]);
      }
      best.forEach(([, s, t], oi) => cut(oi, s, t));
    }
    for (let s = 0; s < l.pts.length - 1; s++) {
      for (const [oi, os] of near(l.pts[s], l.pts[s + 1], 0)) {
        if (oi <= li || (l.brunnel || '') !== (lines[oi].brunnel || '')) continue;
        const hit = crossing(l.pts[s], l.pts[s + 1], lines[oi].pts[os], lines[oi].pts[os + 1]);
        if (hit) { cut(li, s, hit[0]); cut(oi, os, hit[1]); }
      }
    }
  });

  const pieces = [];
  lines.forEach((l, li) => {
    let pts = [l.pts[0]], i = 1;
    const done = () => { if (pts.length > 1) pieces.push({ ...l, pts }); };
    for (const c of cuts[li].sort((a, b) => a.pos - b.pos)) {
      while (i <= Math.floor(c.pos)) pts.push(l.pts[i++]);
      if (gap(pts[0], c.at) < SNAP && pts.length === 1) continue;
      pts.push(c.at);
      done();
      pts = [c.at];
    }
    while (i < l.pts.length) pts.push(l.pts[i++]);
    done();
  });

  const nodes = [], squares = new Map();
  const nodeAt = (p) => {
    const i = Math.floor(p[0] / 5), j = Math.floor(p[1] / 5);
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
      for (const n of squares.get(`${a},${b}`) || []) if (gap(nodes[n].at, p) <= SNAP) return n;
    }
    const k = `${i},${j}`;
    nodes.push({ at: p, pieces: [] });
    squares.set(k, [...(squares.get(k) || []), nodes.length - 1]);
    return nodes.length - 1;
  };
  pieces.forEach((p, i) => {
    p.ends = [nodeAt(p.pts[0]), nodeAt(p.pts[p.pts.length - 1])];
    p.ends.forEach((n) => nodes[n].pieces.push(i));
  });

  const used = new Set();
  const grow = (list, node, kind) => {
    for (;;) {
      const at = nodes[node].pieces;
      if (at.length !== 2) return node;
      const next = at.find((i) => !used.has(i));
      if (next == null || kindOf(pieces[next]) !== kind) return node;
      used.add(next);
      const p = pieces[next], forward = p.ends[0] === node;
      list.push(...(forward ? p.pts : [...p.pts].reverse()).slice(1));
      node = forward ? p.ends[1] : p.ends[0];
    }
  };
  return pieces.flatMap((p, i) => {
    if (used.has(i)) return [];
    used.add(i);
    const kind = kindOf(p), pts = [...p.pts];
    const b = grow(pts, p.ends[1], kind);
    pts.reverse();
    const a = grow(pts, p.ends[0], kind);
    const length = pts.reduce((sum, q, k) => sum + (k ? gap(q, pts[k - 1]) : 0), 0);
    const { name, surface, subclass, bicycle, horse, foot } = p;
    return [{ pts, length, name, surface, subclass, bicycle, horse, foot, stops: [b, a].map((n) => nodes[n].pieces.length === 1), goesOn: [false, false], loop: a === b }];
  });
}

/** The same stretch, walked the other way. */
export function flipped(t) {
  return { ...t, pts: [...t.pts].reverse(), stops: [...t.stops].reverse(), goesOn: [...t.goesOn].reverse() };
}

/** One circle for each place where stretches begin or end. Tiny connectors are left out. */
export function endPoints(stretches, shortest = 30) {
  const out = [];
  for (const t of stretches) {
    if (t.length < shortest) continue;
    [t.pts[0], t.pts[t.pts.length - 1]].forEach((p, i) => {
      if (!t.goesOn[i] && !out.some((q) => gap(p, q) < 8)) out.push(p);
    });
  }
  return out;
}

/** Evenly spaced points along a line. */
export function samples(pts, step = 15) {
  const out = [pts[0]];
  let left = step;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = gap(a, b);
    let at = left;
    for (; at <= d; at += step) out.push([a[0] + ((b[0] - a[0]) * at) / d, a[1] + ((b[1] - a[1]) * at) / d]);
    left = at - d;
  }
  return out;
}

export function nearestOn(pts, p) {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) best = Math.min(best, toSegment(p, pts[i - 1], pts[i])[0]);
  return best;
}

export function inside(p, rings) {
  let odd = false;
  for (const r of rings) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) odd = !odd;
    }
  }
  return odd;
}

const OPPOSITE = { N: 'south', NE: 'southwest', E: 'west', SE: 'northwest', S: 'north', SW: 'northeast', W: 'east', NW: 'southeast' };
const LONG = { N: 'north', NE: 'northeast', E: 'east', SE: 'southeast', S: 'south', SW: 'southwest', W: 'west', NW: 'northwest' };

/** Plain-language facts. Says so when the map doesn't list something. */
export function describe(t) {
  const paved = t.surface === 'paved' || (!t.surface && t.subclass === 'cycleway');
  const clash = (t.surface === 'paved' && /unpaved/i.test(t.name || '')) || (t.surface === 'unpaved' && /\bpaved/i.test(t.name || ''));
  const surface = clash ? 'Unclear' : t.surface === 'paved' ? 'Paved' : t.surface === 'unpaved' ? 'Unpaved' : paved ? 'Probably paved' : 'Probably dirt';
  const first = t.pts[0], last = t.pts[t.pts.length - 1], straight = gap(first, last);
  const w = wind((Math.atan2(last[0] - first[0], first[1] - last[1]) * 180) / Math.PI);
  const stops = t.stops.filter((stop, i) => stop && !t.goesOn[i]).length;
  const ends = t.loop ? 'It’s a loop' : t.goesOn.some(Boolean) ? 'Goes on past this area' : ['Meets other paths at both ends', 'One end stops on this map', 'Both ends stop on this map'][stops];
  const about = [];
  if (t.wooded >= 0.7) about.push('Mostly in the woods.');
  else if (t.wooded >= 0.25) about.push('Partly in the woods.');
  // Unmapped woods are common, so a low number says nothing about open ground.
  if (t.crosses) about.push('Crosses the river.');
  else if (t.beside >= 0.5) about.push('Runs along the river.');
  else if (t.toRiver < 40) about.push('Gets close to the river.');
  if (t.length > 150 && !t.loop) about.push(t.length / Math.max(straight, 1) > 1.35 ? 'Winding.' : 'Fairly direct.');
  if (clash) about.push(`The name says ${t.surface === 'paved' ? 'unpaved' : 'paved'}, but the map lists it as ${t.surface}.`);
  if (t.bicycle === 'no') about.push('Listed as no bikes.');
  else if (['yes', 'designated', 'permissive'].includes(t.bicycle) || t.subclass === 'cycleway') about.push('Listed as open to bikes.');
  if (['yes', 'designated', 'permissive'].includes(t.horse)) about.push('You may meet horses.');
  return {
    title: t.name || (paved ? 'Paved path' : 'Dirt path'),
    named: !!t.name,
    surface,
    direction: t.loop || straight < 20 ? 'Curves around' : `${OPPOSITE[w][0].toUpperCase()}${OPPOSITE[w].slice(1)} to ${LONG[w]}`,
    ends,
    about: about.join(' '),
    minutes: Math.max(1, Math.round(t.length / 80)),
    system: /north branch/i.test(t.name || '') ? 'Part of a trail system of about 20 miles along the river, reaching the Chicago Botanic Garden.' : '',
  };
}

export const officialPage = AREA.rules;
