"use client";

import { useMemo, useRef, useState } from "react";
import { NET, SETUPS, analyse, place, switchSetup, wedgePoints } from "../lib/court.mjs";

const PICK_DISTANCE = 1.1;
const RADIUS = { ball: 0.26, block: 0.35, def: 0.42, hit: 0.42, mate: 0.42 };
const ARROWS = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, -0.2], ArrowDown: [0, 0.2] };
const HITTERS = [["outside", "Outside"], ["middle", "Middle"], ["opposite", "Opposite"]];
const SLIDERS = [
  { key: "side", label: "Sideways", min: 0.5, max: 3.5, step: 0.1, show: (v) => `${v.toFixed(1)} m` },
  { key: "forward", label: "Forward", min: 0.5, max: 4, step: 0.1, show: (v) => `${v.toFixed(1)} m` },
  { key: "turn", label: "Turn", min: -90, max: 90, step: 5, show: (v) => `${v}°` },
];

function nameOf(p) {
  if (p.kind === "ball") return "Ball";
  if (p.kind === "hit") return "Hitter";
  if (p.kind === "mate") return `Teammate ${p.label}`;
  return `${p.kind === "block" ? "Blocker" : "Defender"} ${p.label}`;
}

export default function Court() {
  const [pieces, setPieces] = useState(SETUPS.outside);
  const [setup, setSetup] = useState("outside");
  const [selectedId, setSelectedId] = useState("d5");
  const svg = useRef(null);
  const drag = useRef(null);
  const [shot, setShot] = useState("hard");
  const view = useMemo(() => analyse(pieces, shot), [pieces, shot]);
  const selected = pieces.find((p) => p.id === selectedId);
  const { ball, hitter, cone } = view;

  const change = (id, fn) => setPieces((all) => all.map((p) => (p.id === id ? fn(p) : p)));

  function toCourt(e) {
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current.getScreenCTM().inverse());
    return { x: pt.x, y: pt.y };
  }

  function down(e) {
    if (drag.current) return;
    const at = toCourt(e);
    const near = pieces
      .map((p) => ({ p, d: Math.hypot(p.x - at.x, p.y - at.y) }))
      .sort((a, b) => a.d - b.d)[0];
    if (near.d > PICK_DISTANCE) return setSelectedId(null);
    svg.current.setPointerCapture(e.pointerId);
    drag.current = { pointer: e.pointerId, id: near.p.id, dx: near.p.x - at.x, dy: near.p.y - at.y };
    setSelectedId(near.p.id);
  }

  function move(e) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    const at = toCourt(e);
    change(d.id, (p) => place(p, at.x + d.dx, at.y + d.dy));
  }

  function up(e) {
    if (drag.current?.pointer === e.pointerId) drag.current = null;
  }

  function key(e, p) {
    const step = ARROWS[e.key];
    if (!step) return;
    e.preventDefault();
    change(p.id, (q) => place(q, q.x + step[0], q.y + step[1]));
  }

  function choose(name) {
    setSetup(name);
    setPieces((all) => switchSetup(all, name));
  }

  function reset() {
    setPieces(SETUPS[setup]);
  }

  const canSwap = selected?.kind === "def" || selected?.kind === "block";

  return (
    <main>
      <p className="score">
        {view.hasShot ? <><strong>{view.covered}%</strong> of hitting area covered</> : "No shot over the net from here"}
      </p>
      <ul className="key">
        <li><i className="k-shadow" />{shot === "soft" ? "Over the block" : `Block ${view.block}%`}</li>
        <li><i className="k-cover" />Defenders {view.defenders}%</li>
        <li><i className="k-open" />Open {view.open}%</li>
      </ul>
      <div className="controls">
        <div className="switch" role="group" aria-label="Hitter setup">
          {HITTERS.map(([id, label]) => (
            <button key={id} aria-pressed={setup === id} onClick={() => choose(id)}>{label}</button>
          ))}
        </div>
        <div className="switch" role="group" aria-label="Type of shot">
          <button aria-pressed={shot === "hard"} onClick={() => setShot("hard")}>Hard</button>
          <button aria-pressed={shot === "soft"} onClick={() => setShot("soft")}>Soft</button>
        </div>
      </div>

      <svg
        ref={svg}
        className="court"
        viewBox="-1.1 -0.2 11.2 18.4"
        role="group"
        aria-label="Volleyball court seen from above, defending team at the top"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <defs>
          <clipPath id="their-court"><rect width="9" height={NET} /></clipPath>
          <clipPath id="swing-area"><polygon points={wedgePoints(ball, cone)} /></clipPath>
          <clipPath id="their-side"><rect x="-3" y="-3" width="15" height={NET + 3} /></clipPath>
          <mask id="open-area" maskUnits="userSpaceOnUse" x="0" y="0" width="9" height={NET}>
            {shot === "soft"
              ? <circle cx={ball.x} cy={ball.y} r={view.range} fill="white" clipPath="url(#swing-area)" />
              : <polygon points={wedgePoints(ball, cone)} fill="white" />}
            {view.shadows.map((s, i) => <polygon key={i} points={wedgePoints(ball, s)} fill="black" />)}
            {view.ovals.map((o) => (
              <ellipse key={o.id} cx={o.x} cy={o.y} rx={o.rx} ry={o.ry} transform={`rotate(${o.turn} ${o.x} ${o.y})`} fill="black" />
            ))}
          </mask>
        </defs>

        <rect className="floor" width="9" height="18" />
        <rect className="open" width="9" height={NET} mask="url(#open-area)" />
        <g className="shadow" clipPath="url(#their-court)">
          {view.shadows.map((s, i) => <polygon key={i} points={wedgePoints(ball, s)} />)}
        </g>
        <g clipPath="url(#their-side)">
          {view.ovals.map((o) => (
            <ellipse
              key={o.id}
              className={o.id === selectedId ? "oval on" : "oval"}
              cx={o.x} cy={o.y} rx={o.rx} ry={o.ry}
              transform={`rotate(${o.turn} ${o.x} ${o.y})`}
            />
          ))}
        </g>
        <path className="line" d="M0 6H9M0 12H9" />
        <path className="net" d="M-0.5 9H9.5" />
        <line
          className="swing"
          x1={hitter.x} y1={hitter.y}
          x2={ball.x + Math.cos(cone.angle) * 2.2} y2={ball.y + Math.sin(cone.angle) * 2.2}
        />

        {pieces.map((p) => (
          <g
            key={p.id}
            className={`piece ${p.kind}${p.id === selectedId ? " on" : ""}`}
            transform={`translate(${p.x} ${p.y})`}
            tabIndex={0}
            role="button"
            aria-label={`${nameOf(p)}. Arrow keys move it.`}
            onFocus={() => !drag.current && setSelectedId(p.id)}
            onKeyDown={(e) => key(e, p)}
          >
            <circle r={RADIUS[p.kind]} />
            {p.label && <text dy="0.17">{p.label}</text>}
          </g>
        ))}
      </svg>

      <section className="panel" aria-label="Selected piece">
        <div className="panel-top">
          <h2>{selected ? nameOf(selected) : "Tap a piece"}</h2>
          <div className="actions">
            {canSwap && (
              <button onClick={() => change(selected.id, (p) => ({ ...p, kind: p.kind === "def" ? "block" : "def" }))}>
                {selected.kind === "def" ? "Make blocker" : "Make defender"}
              </button>
            )}
            <button onClick={reset}>Reset</button>
          </div>
        </div>
        {selected?.kind === "def" ? (
          SLIDERS.map((s) => (
            <div className="slider" key={s.key}>
              <label htmlFor={s.key}>{s.label}</label>
              <input
                id={s.key} type="range" min={s.min} max={s.max} step={s.step}
                value={selected[s.key]}
                onChange={(e) => { const v = Number(e.target.value); change(selected.id, (p) => ({ ...p, [s.key]: v })); }}
              />
              <output htmlFor={s.key}>{s.show(selected[s.key])}</output>
            </div>
          ))
        ) : (
          <p className="hint">
            {selected?.kind === "hit" || selected?.kind === "ball"
              ? shot === "soft"
                ? "Tips and rolls go over the block, up to 80° either side of the dashed line, and land within 5 m of the ball."
                : "The hitter swings along the dashed line and can turn the shot 55° either way."
              : "Drag any piece to move it. Tap a defender to change how far they reach."}
          </p>
        )}
      </section>
    </main>
  );
}
