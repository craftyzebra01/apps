import test from "node:test";
import assert from "node:assert/strict";
import { START, analyse, inReach, inWedge, place, reach, shadow, swing } from "./court.mjs";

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

test("removing a blocker or shrinking a reach never closes space", () => {
  const base = analyse(START).uncovered;
  assert.ok(base > 0 && base < 100);
  assert.ok(analyse(START.filter((p) => p.id !== "d3")).uncovered >= base);
  assert.ok(analyse(START.map((p) => (p.id === "d6" ? { ...p, side: 0.5, forward: 0.5 } : p))).uncovered >= base);
});

test("pieces stay on their own side", () => {
  const def = START.find((p) => p.id === "d6");
  const b = START.find((p) => p.id === "ball");
  assert.ok(place(def, 4, 15).y < 9);
  assert.ok(place(b, 4, 2).y > 9);
  assert.equal(START.length, 13);
});
