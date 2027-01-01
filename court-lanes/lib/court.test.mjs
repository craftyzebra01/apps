import test from "node:test";
import assert from "node:assert/strict";
import { SETUPS, analyse, inReach, inWedge, place, reach, shadow, swing, switchSetup } from "./court.mjs";

const START = SETUPS.outside;
const ball = { x: 4.5, y: 10 };

test("a blocker hides the court straight behind them and nothing in front", () => {
  const s = shadow(ball, { x: 4.5, y: 8.7 });
  assert.ok(inWedge(ball, s, 4.5, 2));
  assert.ok(!inWedge(ball, s, 4.5, 9.5));
  assert.ok(!inWedge(ball, s, 0.5, 5));
});

test("a blocker nearer the ball hides more", () => {
  assert.ok(shadow(ball, { x: 4.5, y: 8.7 }).half > shadow(ball, { x: 4.5, y: 7 }).half);
});

test("the approach line decides which side the hitter can reach", () => {
  const goingRight = swing({ x: 3, y: 11 }, ball);
  assert.ok(inWedge(ball, goingRight, 9, 8));
  assert.ok(!inWedge(ball, goingRight, 0, 8));
});

test("an oval reaches further forward than back, and turns", () => {
  const def = { x: 4.5, y: 4, side: 1, forward: 3, turn: 0 };
  assert.ok(inReach(reach(def), 4.5, 6.9));
  assert.ok(!inReach(reach(def), 4.5, 3));
  assert.ok(inReach(reach({ ...def, turn: 90 }), 1.6, 4));
  assert.ok(!inReach(reach({ ...def, turn: 90 }), 4.5, 6.9));
});

test("block, defenders and open add up to the whole hitting area", () => {
  for (const shot of ["hard", "soft"]) {
    const v = analyse(START, shot);
    assert.equal(v.block + v.defenders, v.covered);
    assert.equal(v.covered + v.open, 100);
  }
});

test("removing a blocker or shrinking a reach never adds coverage", () => {
  const base = analyse(START).covered;
  assert.ok(base > 0 && base < 100);
  assert.ok(analyse(START.filter((p) => p.id !== "d3")).covered <= base);
  assert.ok(analyse(START.map((p) => (p.id === "d6" ? { ...p, side: 0.5, forward: 0.5 } : p))).covered <= base);
});

test("nobody defending means nothing is covered", () => {
  const alone = START.filter((p) => p.kind === "hit" || p.kind === "ball");
  assert.equal(analyse(alone).covered, 0);
});

test("soft shots ignore the block", () => {
  const noDefenders = START.filter((p) => p.kind !== "def");
  assert.equal(analyse(noDefenders, "soft").covered, 0);
  assert.ok(analyse(noDefenders, "hard").covered > 0);
});

test("a hitter facing away from the net has no shot", () => {
  const away = START.map((p) => (p.kind === "hit" ? { ...p, x: 4, y: 9.5 } : p.kind === "ball" ? { ...p, x: 4, y: 15 } : p));
  assert.equal(analyse(away).hasShot, false);
});

test("pieces stay on their own side", () => {
  const def = START.find((p) => p.id === "d6");
  const b = START.find((p) => p.id === "ball");
  assert.ok(place(def, 4, 15).y < 9);
  assert.ok(place(b, 4, 2).y > 9);
  assert.equal(START.length, 13);
});

test("every setup has the same 13 pieces, legally placed, with a partly covered shot", () => {
  const ids = START.map((p) => p.id).sort();
  for (const pieces of Object.values(SETUPS)) {
    assert.deepEqual(pieces.map((p) => p.id).sort(), ids);
    for (const p of pieces) assert.deepEqual(place(p, p.x, p.y), p);
    const v = analyse(pieces);
    assert.ok(v.covered > 0 && v.covered < 100);
  }
});

test("switching setup moves players but keeps defender reach", () => {
  const tuned = START.map((p) => (p.id === "d6" ? { ...p, side: 3.1, forward: 0.9, x: 1 } : p));
  const d6 = switchSetup(tuned, "middle").find((p) => p.id === "d6");
  assert.deepEqual([d6.side, d6.forward, d6.x], [3.1, 0.9, 4.5]);
});
