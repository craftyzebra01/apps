import test from 'node:test';
import assert from 'node:assert/strict';
import { stepManual } from './manual.js';
import { buildWorld, refine } from './world.js';
import { nearestOn } from './trails.js';

const square = (x0, y0, x1, y1) => ({ rings: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]] });
const bend = [[0, 0], [0, -80], [40, -140], [120, -150]];
const world = buildWorld({
  paths: [{ pts: bend, subclass: 'path' }], roads: [{ pts: [[-90, -200], [-90, 100]], class: 'minor' }], rivers: [],
  waters: [square(30, -60, 60, 0)], woods: [square(-150, -250, 200, 50)], parks: [],
});

test('trees line the trail but stay off it, the road and the water', () => {
  const trees = world.treesNear([0, -40], 80);
  assert.ok(trees.length > 300, String(trees.length));
  assert.ok(trees.every((t) => nearestOn(bend, t) > 2.7));
  assert.ok(trees.every((t) => nearestOn([[-90, -200], [-90, 100]], t) >= 7));
  assert.ok(!trees.some(([x, y]) => x > 30 && x < 60 && y > -60 && y < 0));
  for (const side of [-1, 1]) assert.ok(trees.some(([x, y]) => x * side > 2.7 && x * side < 8 && y > -60 && y < -10));
  assert.deepEqual(world.treesNear([0, -40], 80), trees);
});
test('long steps are broken up', () => {
  assert.ok(refine([[0, 0], [23, 0]]).every((p, i, l) => !i || p[0] - l[i - 1][0] <= 5));
});
test('manual mode follows a bending trail to its end', () => {
  let me = { at: [0, 0], heading: 0 };
  for (let i = 0; i < 60 * 90; i++) {
    me = stepManual(me, { forward: true }, 1 / 60, world.nearestPath);
    if (me.at[0] > 115) break;
    assert.ok(nearestOn(bend, me.at) < 3, `strayed at ${me.at}`);
  }
  assert.ok(me.at[0] > 115, String(me.at));
});
test('steering and going back work', () => {
  assert.ok(Math.abs(stepManual({ at: [0, 0], heading: 350 }, { right: true }, 0.2, () => null).heading - 9) < 0.01);
  assert.ok(stepManual({ at: [0, 0], heading: 0 }, { back: true }, 1, () => null).at[1] > 3);
});
