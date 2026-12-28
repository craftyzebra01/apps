import { norm, turn } from './geo.js';

const RAD = Math.PI / 180;
const WALK = 3.5, FAST = 12, SPIN = 95;

/**
 * Moves a pretend walker. `keys` holds left, right, forward, back and fast.
 * While going forward on a trail without steering, it follows the bends.
 */
export function stepManual({ at, heading }, keys, seconds, nearestPath) {
  const steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const go = (keys.forward ? 1 : 0) - (keys.back ? 1 : 0);
  let h = norm(heading + steer * SPIN * seconds);
  if (!go) return { at, heading: h };
  const step = go * (keys.fast ? FAST : WALK) * seconds;
  let next = [at[0] + Math.sin(h * RAD) * step, at[1] - Math.cos(h * RAD) * step];
  if (go > 0 && !steer) {
    const path = nearestPath(next, 4);
    if (path) {
      const along = Math.abs(turn(h, path.along)) <= 90 ? path.along : path.along + 180;
      if (Math.abs(turn(h, along)) < 60) {
        h = norm(h + turn(h, along) * Math.min(1, seconds * (keys.fast ? 9 : 5)));
        const pull = Math.min(1, seconds * 5);
        next = [next[0] + (path.at[0] - next[0]) * pull, next[1] + (path.at[1] - next[1]) * pull];
      }
    }
  }
  return { at: next, heading: h };
}

export const KEYS = {
  ArrowUp: 'forward', w: 'forward', ArrowDown: 'back', s: 'back',
  ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', Shift: 'fast',
};
