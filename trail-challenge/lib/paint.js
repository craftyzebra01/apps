// Draws the view from behind the walker onto a plain canvas.
const PITCH = 0.47, CP = Math.cos(PITCH), SP = Math.sin(PITCH), HIGH = 13, BACK = 12;
export const FAR = 118;

const DARK = {
  sky: [14, 21, 19], fog: [30, 50, 44], ground: [29, 50, 38], edge: [62, 60, 46], dirt: [150, 118, 78], paved: [205, 190, 158], road: [84, 98, 91], water: [46, 104, 136],
  trees: ['#1F4A35', '#2F6B4A', '#5B7A3A', '#7C9A4C'], shade: 0.32,
};
const BRIGHT = {
  sky: [190, 220, 238], fog: [214, 228, 216], ground: [186, 210, 168], edge: [150, 140, 112], dirt: [176, 122, 74], paved: [246, 240, 226], road: [150, 158, 154], water: [96, 164, 200],
  trees: ['#2C6B49', '#46916A', '#6B9142', '#92B65C'], shade: 0.22,
};
const rgb = (c) => `rgb(${c.join()})`;
const mix = (a, b, k) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join()})`;
const haze = (z) => Math.max(0, Math.min(1, (z - 30) / 78));

const sprites = new Map();
function treeSprites(look) {
  if (sprites.has(look)) return sprites.get(look);
  const set = [0, 1].map((kind) => [0, 1, 2, 3, 4, 5].map((level) => {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 192;
    const g = c.getContext('2d');
    const [dark, lit] = look.trees.slice(kind * 2);
    const blob = (list, color) => { g.fillStyle = color; for (const [x, y, r] of list) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } };
    g.fillStyle = '#4B3A28';
    g.fillRect(57, 150, 14, 42);
    if (kind === 0) {
      for (const [top, base, half] of [[64, 166, 60], [36, 124, 50], [6, 84, 38]]) {
        g.fillStyle = dark; g.beginPath(); g.moveTo(64, top); g.lineTo(64 + half, base); g.lineTo(64 - half, base); g.fill();
        g.fillStyle = lit; g.beginPath(); g.moveTo(64, top); g.lineTo(64 - half * 0.12, base); g.lineTo(64 - half, base); g.fill();
      }
    } else {
      blob([[64, 62, 46], [36, 100, 34], [92, 100, 34], [64, 118, 40]], dark);
      blob([[52, 50, 28], [30, 92, 20], [72, 98, 18]], lit);
    }
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = level / 5.6;
    g.fillStyle = rgb(look.fog);
    g.fillRect(0, 0, 128, 192);
    return c;
  }));
  sprites.set(look, set);
  return set;
}

/** `me` is { at: [x, y], heading, facing }. Sizes are in CSS pixels. */
export function paintTrail(canvas, world, me, { width, height, scale, bright }) {
  const g = canvas.getContext('2d');
  if (!g) return;
  const look = bright ? BRIGHT : DARK;
  const focal = height * 0.616, cx = width / 2, cy = height * 0.455;
  const a = (me.heading * Math.PI) / 180, sa = Math.sin(a), ca = Math.cos(a);
  const ox = me.at[0] - sa * BACK, oy = me.at[1] + ca * BACK;
  const cam = (p) => {
    const dx = p[0] - ox, dn = oy - p[1], d = dx * sa + dn * ca;
    return [dx * ca - dn * sa, d * CP + HIGH * SP, HIGH * CP - d * SP];
  };
  const scr = (c) => [cx + (focal * c[0]) / c[1], cy + (focal * c[2]) / c[1]];
  const horizon = cy - (focal * SP) / CP;
  g.setTransform(scale, 0, 0, scale, 0, 0);

  const sky = g.createLinearGradient(0, 0, 0, horizon + 20);
  sky.addColorStop(0, rgb(look.sky)); sky.addColorStop(1, rgb(look.fog));
  g.fillStyle = sky; g.fillRect(0, 0, width, height);
  const fade = (color) => {
    const f = g.createLinearGradient(0, horizon, 0, height * 0.557);
    f.addColorStop(0, rgb(look.fog)); f.addColorStop(1, rgb(color));
    return f;
  };
  g.fillStyle = fade(look.ground); g.fillRect(0, horizon, width, height);

  // Water: cut each shape off just in front of the camera, then fill it.
  g.fillStyle = fade(look.water);
  for (const { rings } of world.waterNear(me.at, FAR)) {
    g.beginPath();
    for (const ring of rings) {
      const pts = ring.map(cam), out = [];
      pts.forEach((c, i) => {
        const b = pts[(i + pts.length - 1) % pts.length], near = 3;
        if ((c[1] > near) !== (b[1] > near)) { const t = (near - b[1]) / (c[1] - b[1]); out.push([b[0] + (c[0] - b[0]) * t, near, b[2] + (c[2] - b[2]) * t]); }
        if (c[1] > near) out.push(c);
      });
      out.map(scr).forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.closePath();
    }
    g.fill('evenodd');
  }

  const strip = ({ pts, box }, wide, color) => {
    if (!box) return;
    let prev = null;
    for (let i = 0; i < pts.length; i++) {
      const c = cam(pts[i]);
      if (c[1] < 3 || c[1] > FAR + 10) { prev = null; continue; }
      const p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)], n = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const nx = ((q[1] - p[1]) / n) * (wide / 2), ny = (-(q[0] - p[0]) / n) * (wide / 2);
      const l = cam([pts[i][0] - nx, pts[i][1] - ny]), r = cam([pts[i][0] + nx, pts[i][1] + ny]);
      if (l[1] < 2 || r[1] < 2) { prev = null; continue; }
      const now = [scr(l), scr(r)], paint = mix(color, look.fog, haze(c[1]));
      g.fillStyle = paint; g.strokeStyle = paint; g.lineWidth = 0.8;
      if (prev) {
        g.beginPath(); g.moveTo(...prev[0]); g.lineTo(...prev[1]); g.lineTo(...now[1]); g.lineTo(...now[0]); g.closePath(); g.fill(); g.stroke();
      }
      if (i === 0 || i === pts.length - 1) {
        // Round ends keep forks and tile joins from showing gaps.
        const s = scr(c), k = focal / c[1];
        g.beginPath(); g.ellipse(s[0], s[1], (k * wide) / 2, ((k * wide) / 2) * Math.min(1, (HIGH / c[1]) * 1.05), 0, 0, 7); g.fill();
      }
      prev = now;
    }
  };
  const lines = world.linesNear(me.at, FAR), of = (kind) => lines.filter((l) => l.kind === kind);
  of('river').forEach((l) => strip(l, l.width, look.water));
  of('road').forEach((l) => strip(l, l.width, look.road));
  of('path').forEach((l) => strip(l, l.width + 1, look.edge));
  of('path').forEach((l) => strip(l, l.width, l.paved ? look.paved : look.dirt));

  const mine = cam(me.at)[1], glow = scr(cam(me.at)), unit = focal / mine;
  g.fillStyle = 'rgba(77,163,255,.28)';
  g.beginPath(); g.ellipse(glow[0], glow[1], unit * 1.65, unit * 1.1, 0, 0, 7); g.fill();

  const set = treeSprites(look), seen = [];
  const ahead = [me.at[0] + sa * 50, me.at[1] - ca * 50];
  for (const t of world.treesNear(ahead, 85)) {
    const c = cam(t);
    if (c[1] < 11 || c[1] > FAR) continue;
    const p = scr(c), h = (focal * t[2] * CP) / c[1], w = h * 0.667;
    if (p[0] < -w || p[0] > width + w) continue;
    seen.push([c[1], p, h, w, t[3]]);
  }
  seen.sort((x, y) => y[0] - x[0]);
  for (const [z, p, h, w, kind] of seen) {
    const k = haze(z);
    // Trees between you and the camera turn see-through instead of hiding you.
    const blocks = z < mine + 0.5 && Math.abs(p[0] - glow[0]) < w / 2 + unit * 1.3 && p[1] - h < glow[1] + unit * 1.3;
    g.globalAlpha = blocks ? 0.18 : 1;
    g.fillStyle = `rgba(6,14,11,${(look.shade * (1 - k)).toFixed(2)})`;
    g.beginPath(); g.ellipse(p[0], p[1], w * 0.5, w * 0.22, 0, 0, 7); g.fill();
    g.drawImage(set[kind][Math.round(k * 5)], p[0] - w / 2, p[1] - h, w, h);
  }

  g.globalAlpha = 1;

  if (!me.facing) {
    g.beginPath(); g.arc(glow[0], glow[1], unit * 0.55, 0, 7);
    g.fillStyle = '#2E8DF5'; g.fill(); g.strokeStyle = '#FFFFFF'; g.lineWidth = 3; g.stroke();
    return;
  }
  const tip = [[0, 1.75], [1.2, -1.15], [0, -0.55], [-1.2, -1.15]].map(([u, v]) => scr(cam([me.at[0] + u * ca + v * sa, me.at[1] + u * sa - v * ca])));
  const arrow = (dy, fill) => { g.beginPath(); tip.forEach((q, i) => (i ? g.lineTo(q[0], q[1] + dy) : g.moveTo(q[0], q[1] + dy))); g.closePath(); g.fillStyle = fill; g.fill(); };
  arrow(5, 'rgba(6,14,11,.6)');
  arrow(-5, '#2E8DF5');
  g.strokeStyle = '#FFFFFF'; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke();
}
