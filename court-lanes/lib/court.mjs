// All distances are metres. The court is 9 wide and 18 long, with the net at y = 9.
export const NET = 9;
export const BLOCK_RADIUS = 0.35;
export const BACK_REACH = 0.8;
// How far either side of the approach line a hitter can turn the shot. An estimate.
export const SWING = (55 * Math.PI) / 180;

// Tips and rolls go over the block, can be turned further, and land short. Estimates.
export const SOFT_SWING = (80 * Math.PI) / 180;
export const SOFT_RANGE = 5;

const STEP = 0.25;

const mate = (n, label, x, y) => ({ id: `a${n}`, kind: "mate", label, x, y });
const def = (n, x, y, side, forward, turn = 0) => ({ id: `d${n}`, kind: "def", label: String(n), x, y, side, forward, turn });
const block = (n, x) => ({ ...def(n, x, 8.7, 1.4, 1.6), kind: "block" });
const hitter = (x, y) => ({ id: "hit", kind: "hit", label: "H", x, y });
const ballAt = (x, y) => ({ id: "ball", kind: "ball", label: "", x, y });

// Starting positions for each hitter. Defenders are numbered by rotation position, so
// 1 and 2 are on the left of the screen because their team faces down it.
export const SETUPS = {
  outside: [
    mate(1, "S", 5.8, 10.2), mate(2, "M", 4.1, 10.6), mate(3, "R", 7.9, 11.6), mate(4, "L", 2.5, 13.2), mate(5, "O", 6.1, 14.6),
    def(1, 1.2, 3.8, 1.4, 1.8), block(2, 0.95), block(3, 2),
    def(4, 7.2, 6.5, 1.3, 1.2), def(5, 7.6, 3.6, 1.4, 2, 25), def(6, 4.5, 1.6, 2, 1.6),
    hitter(0, 11.3), ballAt(0.7, 10),
  ],
  middle: [
    mate(1, "S", 6, 10), mate(2, "O", 1.2, 11.8), mate(3, "R", 8, 11.8), mate(4, "L", 3, 13.4), mate(5, "O", 6, 14.6),
    def(1, 1.7, 4.2, 1.4, 1.8), def(2, 1.7, 7.6, 1.3, 1.2), block(3, 4.6),
    def(4, 7.3, 7.6, 1.3, 1.2), def(5, 7.3, 4.2, 1.4, 2), def(6, 4.5, 1.6, 2, 1.6),
    hitter(4.4, 11.2), ballAt(4.6, 9.8),
  ],
  opposite: [
    mate(1, "S", 6, 10.2), mate(2, "M", 4.3, 10.6), mate(3, "O", 1.1, 11.6), mate(4, "L", 6.5, 13.2), mate(5, "O", 2.9, 14.6),
    def(1, 1.4, 3.6, 1.4, 1.8, -25), def(2, 1.8, 6.5, 1.3, 1.2), block(3, 7),
    block(4, 8.05), def(5, 7.8, 3.8, 1.4, 2), def(6, 4.5, 1.6, 2, 1.6),
    hitter(9, 11.3), ballAt(8.3, 10),
  ],
};

// Moves everyone to a setup but keeps how far each defender was set to reach.
export function switchSetup(pieces, name) {
  return SETUPS[name].map((p) => {
    const old = pieces.find((q) => q.id === p.id);
    return "side" in p && old ? { ...p, side: old.side, forward: old.forward } : p;
  });
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Keeps each piece on its own side of the net and on the screen.
export function place(piece, x, y) {
  const top = piece.kind === "def" || piece.kind === "block";
  const gap = piece.kind === "ball" ? 0.15 : 0.4;
  return {
    ...piece,
    x: clamp(x, -0.7, 9.7),
    y: top ? clamp(y, -0.4, NET - 0.3) : clamp(y, NET + gap, 18.4),
  };
}

const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);

function turnBetween(a, b) {
  const d = a - b;
  return Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
}

// The hitter swings along the line from their body through the ball.
export function swing(hitter, ball, shot = "hard") {
  const same = Math.hypot(ball.x - hitter.x, ball.y - hitter.y) < 0.05;
  return { angle: same ? -Math.PI / 2 : angle(hitter, ball), half: shot === "soft" ? SOFT_SWING : SWING, distance: 0 };
}

// The part of the court hidden behind one blocker, as seen from the ball.
export function shadow(ball, blocker) {
  const distance = Math.hypot(blocker.x - ball.x, blocker.y - ball.y);
  const half = distance <= BLOCK_RADIUS ? Math.PI / 2 : Math.asin(BLOCK_RADIUS / distance);
  return { angle: angle(ball, blocker), half, distance: distance * Math.cos(half) };
}

export function inWedge(ball, wedge, x, y) {
  return (
    Math.hypot(x - ball.x, y - ball.y) >= wedge.distance &&
    turnBetween(angle(ball, { x, y }), wedge.angle) <= wedge.half
  );
}

// SVG points for a wedge that runs well past the edge of the court.
export function wedgePoints(ball, wedge) {
  const { half: h, distance: d } = wedge;
  return [[-h, d], [-h, 60], [0, 90], [h, 60], [h, d]]
    .map(([turn, far]) => {
      const a = wedge.angle + turn;
      return `${(ball.x + Math.cos(a) * far).toFixed(3)},${(ball.y + Math.sin(a) * far).toFixed(3)}`;
    })
    .join(" ");
}

// The coverage oval. "Forward" is toward the net until the oval is turned.
export function reach(def) {
  const r = (def.turn * Math.PI) / 180;
  const shift = (def.forward - BACK_REACH) / 2;
  return {
    x: def.x - Math.sin(r) * shift,
    y: def.y + Math.cos(r) * shift,
    rx: def.side,
    ry: (def.forward + BACK_REACH) / 2,
    turn: def.turn,
  };
}

export function inReach(oval, x, y) {
  const r = (oval.turn * Math.PI) / 180;
  const dx = x - oval.x;
  const dy = y - oval.y;
  const u = dx * Math.cos(r) + dy * Math.sin(r);
  const v = -dx * Math.sin(r) + dy * Math.cos(r);
  return (u / oval.rx) ** 2 + (v / oval.ry) ** 2 <= 1;
}

// Splits the area the hitter can reach into block, defenders and open, adding up to 100%.
// Space behind the block that a defender also reaches counts as block.
export function analyse(pieces, shot = "hard") {
  const ball = pieces.find((p) => p.kind === "ball");
  const hitter = pieces.find((p) => p.kind === "hit");
  const cone = swing(hitter, ball, shot);
  const range = shot === "soft" ? SOFT_RANGE : Infinity;
  const shadows = shot === "soft" ? [] : pieces.filter((p) => p.kind === "block").map((p) => shadow(ball, p));
  const ovals = pieces.filter((p) => p.kind === "def").map((p) => ({ id: p.id, ...reach(p) }));
  let area = 0;
  let blocked = 0;
  let defended = 0;
  for (let x = STEP / 2; x < 9; x += STEP) {
    for (let y = STEP / 2; y < NET; y += STEP) {
      if (!inWedge(ball, cone, x, y) || Math.hypot(x - ball.x, y - ball.y) > range) continue;
      area += 1;
      if (shadows.some((s) => inWedge(ball, s, x, y))) blocked += 1;
      else if (ovals.some((o) => inReach(o, x, y))) defended += 1;
    }
  }
  const covered = area ? Math.round(((blocked + defended) / area) * 100) : 0;
  const block = area ? Math.min(covered, Math.round((blocked / area) * 100)) : 0;
  return {
    ball, hitter, cone, range, shadows, ovals,
    hasShot: area > 0, covered, block, defenders: covered - block, open: area ? 100 - covered : 0,
  };
}
