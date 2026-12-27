import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStretches, describe, inside, nearestOn, samples } from './trails.js';

const line = (pts, extra) => ({ pts, subclass: 'path', surface: 'unpaved', ...extra });
const lengths = (list) => list.map((t) => Math.round(t.length)).sort((a, b) => a - b);

test('a side trail splits the main trail at the fork', () => {
  const out = buildStretches([line([[0, 0], [100, 0], [300, 0]]), line([[150, 1], [150, 90]])]);
  assert.deepEqual(lengths(out), [89, 150, 150]);
  assert.ok(out.every((t) => t.deadEnds === 1));
});
test('pieces from neighbouring map tiles become one stretch', () => {
  const out = buildStretches([line([[0, 0], [100, 0]]), line([[200, 0], [100.4, 0.4]]), line([[200, 0], [260, 0]])]);
  assert.deepEqual(lengths(out), [260]);
  assert.equal(out[0].deadEnds, 2);
});
test('trails that cross meet, unless one is a bridge', () => {
  const a = line([[0, 0], [200, 0]]), b = [[100, -80], [100, 80]];
  assert.equal(buildStretches([a, line(b)]).length, 4);
  assert.equal(buildStretches([a, line(b, { brunnel: 'bridge' })]).length, 2);
});
test('a change of surface starts a new stretch', () => {
  assert.equal(buildStretches([line([[0, 0], [100, 0]]), line([[100, 0], [200, 0]], { surface: 'paved' })]).length, 2);
});
test('loops are kept whole', () => {
  const out = buildStretches([line([[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]])]);
  assert.deepEqual([lengths(out), out[0].loop], [[400], true]);
});
test('descriptions are honest about missing facts', () => {
  const [t] = buildStretches([{ pts: [[0, 0], [0, -400]], subclass: 'path' }]);
  const d = describe({ ...t, wooded: 1, beside: 0, toRiver: 200 });
  assert.equal(d.surface, 'Probably dirt');
  assert.equal(d.minutes, 5);
  assert.match(d.direction, /^(North to south|South to north)$/);
  assert.equal(d.about, 'Mostly in the woods. Fairly direct.');
});
test('a name that disagrees with the surface is flagged', () => {
  const [t] = buildStretches([{ pts: [[0, 0], [0, -400]], subclass: 'path', surface: 'paved', name: 'Yellow Unpaved Trail' }]);
  assert.equal(describe({ ...t, wooded: 1, beside: 0, toRiver: 200 }).surface, 'Unclear');
  assert.equal(describe({ ...t, name: 'Red Paved Trail', wooded: 1, beside: 0, toRiver: 200 }).surface, 'Paved');
});
test('geometry helpers', () => {
  assert.equal(samples([[0, 0], [40, 0]], 15).length, 3);
  assert.equal(nearestOn([[0, 0], [10, 0]], [5, 7]), 7);
  assert.equal(inside([5, 5], [[[0, 0], [10, 0], [10, 10], [0, 10]]]), true);
  assert.equal(inside([15, 5], [[[0, 0], [10, 0], [10, 10], [0, 10]]]), false);
});
