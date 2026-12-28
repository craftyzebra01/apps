'use client';

import { useEffect, useRef } from 'react';
import { norm, turn } from '../lib/geo';
import { paintTrail } from '../lib/paint';
import { toMeters } from '../lib/trailData';

/** The view from behind you. `live` holds the newest position and heading. */
export default function TrailView({ live, world, manual, bright }) {
  const canvas = useRef(null);

  useEffect(() => {
    const el = canvas.current;
    let me = null, drawn = '', last = 0, timer, stopped = false;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const frame = (now) => {
      if (stopped) return;
      const { pos, heading, course } = live.current;
      const seconds = Math.min(0.1, (now - last) / 1000);
      last = now;
      let moving = false;
      if (pos) {
        const facing = heading ?? course ?? null;
        let at = toMeters(pos.at);
        // GPS wanders under trees, so hold the marker on a trail when one is close enough.
        if (!manual) at = world.nearestPath(at, Math.min(12, Math.max(5, pos.accuracy)))?.at ?? at;
        const jump = me && Math.hypot(at[0] - me.at[0], at[1] - me.at[1]) > 60;
        if (!me || jump || calm || manual) me = { at, heading: facing ?? 0, facing: facing != null };
        else {
          const k = Math.min(1, seconds * 4), spin = turn(me.heading, facing ?? me.heading);
          me = {
            at: [me.at[0] + (at[0] - me.at[0]) * k, me.at[1] + (at[1] - me.at[1]) * k],
            heading: norm(me.heading + spin * Math.min(1, seconds * 6)), facing: facing != null,
          };
          moving = Math.abs(spin) > 0.3 || Math.hypot(at[0] - me.at[0], at[1] - me.at[1]) > 0.05;
        }
        const width = el.clientWidth, height = el.clientHeight, scale = Math.min(2, devicePixelRatio || 1);
        const mark = [me.at[0].toFixed(2), me.at[1].toFixed(2), me.heading.toFixed(1), me.facing, width, height, scale].join();
        if (mark !== drawn && width && height) {
          const w = Math.round(width * scale), h = Math.round(height * scale);
          if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
          paintTrail(el, world, me, { width, height, scale, bright });
          moving ||= drawn !== '';
          drawn = mark;
        }
      }
      // Rest when nothing is changing, to save battery.
      timer = moving || manual ? requestAnimationFrame(frame) : setTimeout(() => { timer = requestAnimationFrame(frame); }, 120);
    };
    timer = requestAnimationFrame(frame);
    return () => { stopped = true; cancelAnimationFrame(timer); clearTimeout(timer); };
  }, [live, world, manual, bright]);

  return <canvas ref={canvas} className="trail-view" role="img" aria-label="Trail view from behind you, with trees beside the path" />;
}
