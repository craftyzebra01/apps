import test from 'node:test';
import assert from 'node:assert/strict';
import { circle, distanceText, meters, norm, tilesFor, turn, wind } from './geo.js';

test('angles wrap around north', () => {
  assert.equal(norm(-10), 350);
  assert.equal(turn(350, 10), 20);
  assert.equal(turn(10, 350), -20);
  assert.equal(wind(359), 'N');
  assert.equal(wind(46), 'NE');
});

test('distances are right', () => {
  assert.ok(Math.abs(meters([-87.773, 42.063], [-87.773, 42.072]) - 1001) < 3);
  assert.equal(distanceText(5), '20 ft');
  assert.equal(distanceText(1609.344 * 7.24), '7.2 mi');
});

test('the accuracy circle has the right radius', () => {
  const c = [-87.773, 42.063];
  for (const p of circle(c, 50).geometry.coordinates[0]) assert.ok(Math.abs(meters(c, p) - 50) < 0.6);
});

test('the saved area stays inside the map service limit', () => {
  const list = tilesFor([-87.8, 42.045, -87.75, 42.085], 9, 14);
  assert.ok(list.length > 15 && list.length < 200, String(list.length));
  assert.ok(list.some(([z, x, y]) => z === 14 && x === 4197 && y === 6078));
});
