// All distances are metres. The court is 9 wide and 18 long, with the net at y = 9.
export const NET = 9;
export const BLOCK_RADIUS = 0.35;
export const BACK_REACH = 0.8;
// How far either side of the approach line a hitter can turn the shot. An estimate.
export const SWING = (55 * Math.PI) / 180;

const STEP = 0.25;

export const START = [
  { id: "a1", kind: "mate", label: "S", x: 5.8, y: 10.2 },
  { id: "a2", kind: "mate", label: "M", x: 4.1, y: 10.6 },
  { id: "a3", kind: "mate", label: "R", x: 7.9, y: 11.6 },
  { id: "a4", kind: "mate", label: "L", x: 2.5, y: 13.2 },
  { id: "a5", kind: "mate", label: "O", x: 6.1, y: 14.6 },
  { id: "d1", kind: "def", label: "1", x: 1.2, y: 3.8, side: 1.4, forward: 1.8, turn: 0 },
  { id: "d2", kind: "block", label: "2", x: 0.95, y: 8.7, side: 1.4, forward: 1.6, turn: 0 },
  { id: "d3", kind: "block", label: "3", x: 2.0, y: 8.7, side: 1.4, forward: 1.6, turn: 0 },
  { id: "d4", kind: "def", label: "4", x: 7.2, y: 6.5, side: 1.3, forward: 1.2, turn: 0 },
  { id: "d5", kind: "def", label: "5", x: 7.6, y: 3.6, side: 1.4, forward: 2, turn: 25 },
  { id: "d6", kind: "def", label: "6", x: 4.5, y: 1.6, side: 2, forward: 1.6, turn: 0 },
  { id: "hit", kind: "hit", label: "H", x: 0, y: 11.3 },
  { id: "ball", kind: "ball", label: "", x: 0.7, y: 10 },
];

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
export function swing(hitter, ball) {
  const same = Math.hypot(ball.x - hitter.x, ball.y - hitter.y) < 0.05;
  return { angle: same ? -Math.PI / 2 : angle(hitter, ball), half: SWING, distance: 0 };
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

export function analyse(pieces) {
  const ball = pieces.find((p) => p.kind === "ball");
  const hitter = pieces.find((p) => p.kind === "hit");
  const cone = swing(hitter, ball);
  const shadows = pieces.filter((p) => p.kind === "block").map((p) => shadow(ball, p));
  const ovals = pieces.filter((p) => p.kind === "def").map((p) => ({ id: p.id, ...reach(p) }));
  let all = 0;
  let open = 0;
  for (let x = STEP / 2; x < 9; x += STEP) {
    for (let y = STEP / 2; y < NET; y += STEP) {
      all += 1;
      if (
        inWedge(ball, cone, x, y) &&
        !shadows.some((s) => inWedge(ball, s, x, y)) &&
        !ovals.some((o) => inReach(o, x, y))
      ) open += 1;
    }
  }
  return { ball, hitter, cone, shadows, ovals, uncovered: Math.round((open / all) * 100) };
}
