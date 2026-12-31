'use client';

import { useEffect, useRef, useState } from 'react';
import { KEYS, stepManual } from '../lib/manual';
import { toLngLat, toMeters } from '../lib/trailData';

const PAD = [
  ['left', 'Turn left', 'M14 6 8 12l6 6'],
  ['forward', 'Walk forward', 'M6 14l6-6 6 6'],
  ['right', 'Turn right', 'M10 6l6 6-6 6'],
  ['back', 'Walk back', 'M6 10l6 6 6-6'],
];

/** Moves the pretend walker with the keyboard or the buttons. */
export default function ManualPad({ live, world, active }) {
  const keys = useRef({});
  const [fast, setFast] = useState(false);
  const always = useRef(false);

  useEffect(() => {
    if (!active) return undefined;
    keys.current = {};
    const name = (e) => KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    const down = (e) => {
      const k = name(e);
      if (!k || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.startsWith('Arrow')) e.preventDefault();
      keys.current[k] = true;
    };
    const up = (e) => { const k = name(e); if (k) keys.current[k] = false; };
    const clear = () => { keys.current = {}; };
    addEventListener('keydown', down);
    addEventListener('keyup', up);
    addEventListener('blur', clear);
    let raf, last = performance.now();
    const loop = (now) => {
      const seconds = Math.min(0.1, (now - last) / 1000), k = keys.current;
      last = now;
      if (live.current.pos && (k.left || k.right || k.forward || k.back)) {
        const next = stepManual({ at: toMeters(live.current.pos.at), heading: live.current.heading ?? 0 }, { ...k, fast: k.fast || always.current }, seconds, world.nearestPath);
        live.current.heading = next.heading;
        live.current.pos = { at: toLngLat(next.at), accuracy: 1, time: Date.now() };
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('keydown', down);
      removeEventListener('keyup', up);
      removeEventListener('blur', clear);
    };
  }, [active, live, world]);

  if (!active) return null;
  const hold = (k) => ({
    onPointerDown: (e) => { e.currentTarget.setPointerCapture?.(e.pointerId); keys.current[k] = true; },
    onPointerUp: () => { keys.current[k] = false; },
    onPointerCancel: () => { keys.current[k] = false; },
    onLostPointerCapture: () => { keys.current[k] = false; },
    onContextMenu: (e) => e.preventDefault(),
  });
  return (
    <div className="pad" role="group" aria-label="Move by hand">
      {PAD.map(([k, label, d]) => (
        <button key={k} type="button" className={`pad-${k}`} aria-label={label} {...hold(k)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
        </button>
      ))}
      <button type="button" className="pad-fast" aria-pressed={fast} onClick={() => { always.current = !fast; setFast(!fast); }}>Fast</button>
    </div>
  );
}
