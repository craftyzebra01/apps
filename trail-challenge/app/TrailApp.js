'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { AREA } from '../lib/area';
import { circle, distanceText, meters, norm, turn, wind } from '../lib/geo';
import { askForCompass, watchHeading } from '../lib/heading';
import { saveApp } from '../lib/offline';
import { mapStyle } from '../lib/style';
import { mapProtocol, savedOn, saveArea } from '../lib/tiles';
import { allEnds, getTrails, metersTo, pickedEnds, startNear, trailNear } from '../lib/trailData';
import { describe } from '../lib/trails';

const TOOLS = [
  ['map', 'Map', 'Trails, river and roads'],
  ['gps', 'My position', 'The blue marker on the map'],
  ['compass', 'Compass', 'Which way you are facing'],
  ['turn', 'Turn map with me', 'What is ahead of you stays at the top'],
];
const ALL_ON = { map: true, gps: true, compass: true, turn: true };
const LOCATION_HELP = {
  1: 'Location is off for this app. On iPhone, open Settings, Privacy & Security, Location Services, Safari Websites and choose While Using. Then come back and try again.',
  2: 'Your phone can’t find your position yet. Move to a more open spot.',
  3: 'Still looking for GPS. Open sky helps.',
};
const EMPTY = { type: 'FeatureCollection', features: [] };
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private browsing */ } },
};

function Dial({ heading, big }) {
  const ticks = Array.from({ length: 36 }, (_, i) => i * 10);
  return (
    <svg className={big ? 'dial dial-big' : 'dial'} viewBox="0 0 200 200" role="img"
      aria-label={heading == null ? 'Compass, no reading' : `Compass, facing ${Math.round(heading) % 360} degrees ${wind(heading)}`}>
      <circle cx="100" cy="100" r="96" className="dial-face" />
      {big && ticks.map((t) => <path key={t} d={t % 90 ? 'M100 10V20' : 'M100 10V26'} transform={`rotate(${t - (heading ?? 0)} 100 100)`} className="dial-tick" />)}
      <g transform={`rotate(${-(heading ?? 0)} 100 100)`} opacity={heading == null ? 0.35 : 1}>
        <path d="M100 52L115 100H85Z" className="needle-n" />
        <path d="M100 148L115 100H85Z" className="needle-s" />
        <text x="100" y={big ? 47 : 41} className={big ? '' : 'n-small'}>N</text>
        {big && <><text x="100" y="170">S</text><text x="161" y="108">E</text><text x="39" y="108">W</text></>}
      </g>
    </svg>
  );
}

function Credit() {
  return <p className="credit"><a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a></p>;
}

function TrailCard({ trail, from, nearStart, onList, onClose }) {
  const d = describe(trail);
  return (
    <>
      <h2>{d.title}</h2>
      <dl className="facts">
        <div><dt>Length</dt><dd>{distanceText(trail.length)}</dd></div>
        <div><dt>Walk</dt><dd>About {d.minutes} min</dd></div>
        <div><dt>Surface</dt><dd>{d.surface}</dd></div>
        <div><dt>Direction</dt><dd>{d.direction}</dd></div>
      </dl>
      <p>{d.about} {d.ends}.{from != null && ` ${from < 25 ? 'You’re on it now.' : `${distanceText(from)} from you in a straight line.`}`}</p>
      {d.system && <p>{d.system}</p>}
      {!trail.loop && !trail.goesOn.some(Boolean) && <p>{nearStart ? 'Start is the end closest to you.' : 'You can start from either end.'}</p>}
      <p className="note soft">Length is for the highlighted stretch. The map can’t confirm a trail is official or open, so follow the signs. <a href={AREA.rules} target="_blank" rel="noreferrer">Harms Woods page</a></p>
      <div className="pair">
        <button type="button" className="btn" onClick={onList}>All trails</button>
        <button type="button" className="btn light" onClick={onClose}>Done</button>
      </div>
    </>
  );
}

function TrailList({ trails, failed, onPick, onRetry, onClose }) {
  return (
    <>
      <h2>Trails here</h2>
      {failed && <><p className="warn" role="alert">Trail details need signal, or a saved area.</p><button type="button" className="btn" onClick={onRetry}>Try again</button></>}
      {!failed && !trails && <p role="status">Loading trails</p>}
      {trails && (
        <>
          <p className="note soft">Longest stretches first. Tap any trail on the map to see the shorter ones.</p>
          <div className="list">
            {[...trails].sort((a, b) => b.length - a.length).slice(0, 25).map((t) => {
              const d = describe(t);
              return <button key={t.id} type="button" className="row" onClick={() => onPick(t)}><span>{d.title}<small>{d.surface}. {d.direction}</small></span><b>{distanceText(t.length)}</b></button>;
            })}
          </div>
        </>
      )}
      <button type="button" className="btn light" onClick={onClose}>Done</button>
    </>
  );
}

export default function TrailApp() {
  const box = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);
  const live = useRef({ pos: null, heading: null, shown: null, touching: false });
  const [screen, setScreen] = useState('home');
  const [tools, setTools] = useState(ALL_ON);
  const [sheet, setSheet] = useState(null);
  const [following, setFollowing] = useState(true);
  const [fix, setFix] = useState(null);
  const [heading, setHeading] = useState(null);
  const [problem, setProblem] = useState(null);
  const [now, setNow] = useState(0);
  const [bright, setBright] = useState(false);
  const [saved, setSaved] = useState(null);
  const [saving, setSaving] = useState(null);
  const [saveProblem, setSaveProblem] = useState('');
  const [mapProblem, setMapProblem] = useState('');
  const [installTip, setInstallTip] = useState(false);
  const [copied, setCopied] = useState(false);
  const [round, setRound] = useState(0);
  const [trails, setTrails] = useState(null);
  const [trailsFailed, setTrailsFailed] = useState(false);
  const [picked, setPicked] = useState(null);
  const pick = useRef(null);
  const ends = useRef(EMPTY);
  const showsMe = useRef(false);
  const navigating = screen === 'nav';

  const loadTrails = useCallback(async () => {
    setTrailsFailed(false);
    try {
      const list = await getTrails();
      setTrails(list);
      ends.current = allEnds(list);
      map.current?.getSource('ends')?.setData(ends.current);
      return list;
    } catch {
      setTrailsFailed(true);
      return null;
    }
  }, []);
  const choose = useCallback((found) => {
    // Only use the walker's position when they have left it switched on.
    const { pos } = live.current;
    const near = found && pos && showsMe.current && metersTo(found, pos.at) < 2500;
    const trail = near ? { ...startNear(found, pos.at), nearStart: true } : found;
    pick.current = trail;
    setPicked(trail);
    setSheet(trail ? 'trail' : null);
    map.current?.getSource('picked')?.setData(trail ? trail.line : EMPTY);
    map.current?.getSource('picked-ends')?.setData(trail ? pickedEnds(trail) : EMPTY);
  }, []);

  const showArea = useCallback((animate = true) => {
    const m = map.current;
    if (!m) return;
    const [w, s, e, n] = AREA.view;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    m.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
    m.fitBounds([[w, s], [e, n]], { padding: { top: 110, bottom: 290, left: 24, right: 24 }, bearing: 0, pitch: 0, animate: animate && !calm });
  }, []);

  // The map itself is made once and stays put behind every screen.
  useEffect(() => {
    const startBright = store.get('bright') === '1';
    setBright(startBright);
    maplibregl.addProtocol('trail', mapProtocol);
    let m;
    try {
      m = new maplibregl.Map({
        container: box.current, style: mapStyle(startBright), center: AREA.center, zoom: 13.5,
        minZoom: 9, maxZoom: 19, maxPitch: 60, attributionControl: false, fadeDuration: 0,
      });
    } catch {
      setMapProblem('This browser can’t draw the map. Try Safari on your iPhone.');
      return undefined;
    }
    map.current = m;
    m.touchZoomRotate.enableRotation();
    const addYou = () => {
      if (m.getSource('you')) return;
      const { pos } = live.current;
      m.addSource('you', { type: 'geojson', data: pos ? circle(pos.at, Math.min(pos.accuracy, 2000)) : EMPTY });
      m.addSource('picked', { type: 'geojson', data: pick.current ? pick.current.line : EMPTY });
      const wide = (a, b, c) => ['interpolate', ['exponential', 1.5], ['zoom'], 13, a, 16, b, 19, c];
      const round = { 'line-cap': 'round', 'line-join': 'round' };
      m.addLayer({ id: 'picked-edge', type: 'line', source: 'picked', layout: round, paint: { 'line-color': '#FFFFFF', 'line-width': wide(8, 12, 26) } }, 'road-name');
      m.addLayer({ id: 'picked', type: 'line', source: 'picked', layout: round, paint: { 'line-color': '#E0531F', 'line-width': wide(5, 8, 19) } }, 'road-name');
      m.addSource('ends', { type: 'geojson', data: ends.current });
      m.addSource('picked-ends', { type: 'geojson', data: pick.current ? pickedEnds(pick.current) : EMPTY });
      m.addLayer({ id: 'ends', type: 'circle', source: 'ends', minzoom: 12.5, paint: { 'circle-radius': wide(2.4, 5, 10), 'circle-color': '#FFFFFF', 'circle-stroke-color': '#0E1513', 'circle-stroke-width': wide(1, 2, 3) } });
      m.addLayer({ id: 'picked-ends', type: 'circle', source: 'picked-ends', paint: { 'circle-radius': wide(8, 10, 15), 'circle-color': ['match', ['get', 'kind'], 'start', '#3CCB7F', 'end', '#0E1513', '#8A978F'], 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 3 } });
      m.addLayer({ id: 'picked-names', type: 'symbol', source: 'picked-ends', layout: { 'text-field': ['get', 'label'], 'text-font': ['Noto Sans Bold'], 'text-size': 15, 'text-variable-anchor': ['left', 'right', 'bottom', 'top'], 'text-radial-offset': 1.1, 'text-justify': 'auto', 'text-allow-overlap': true }, paint: { 'text-color': '#FFFFFF', 'text-halo-color': '#0E1513', 'text-halo-width': 2 } });
      m.addLayer({ id: 'you', type: 'fill', source: 'you', paint: { 'fill-color': '#4DA3FF', 'fill-opacity': 0.18 } }, 'road-name');
    };
    m.on('style.load', addYou);
    m.on('error', (e) => { if (!navigator.onLine || /fetch|service/i.test(e.error?.message || '')) setMapProblem('Some of the map couldn’t load. It needs signal, or a saved area.'); });
    m.on('sourcedata', (e) => { if (e.sourceId === 'map' && e.tile?.state === 'loaded') setMapProblem(''); });
    m.on('click', async (e) => {
      const list = await loadTrails();
      if (!list) { setSheet('list'); return; }
      const perPixel = (40075017 * Math.cos((e.lngLat.lat * Math.PI) / 180)) / (512 * 2 ** m.getZoom());
      choose(trailNear(list, e.lngLat.toArray(), perPixel * 24));
    });
    m.on('dragstart', (e) => { if (e.originalEvent) setFollowing(false); });
    const el = box.current;
    const down = () => { live.current.touching = true; };
    const up = (e) => { live.current.touching = (e.touches?.length ?? 0) > 0; };
    el.addEventListener('touchstart', down, { passive: true });
    el.addEventListener('touchend', up);
    el.addEventListener('touchcancel', up);

    const you = document.createElement('div');
    you.className = 'you';
    you.innerHTML = '<svg viewBox="0 0 60 60" aria-hidden="true"><path class="you-arrow" d="M30 5L49 50L30 41L11 50Z"/><circle class="you-dot" cx="30" cy="30" r="12"/></svg>';
    marker.current = new maplibregl.Marker({ element: you, rotationAlignment: 'map', pitchAlignment: 'map' });
    showArea(false);
    loadTrails();

    savedOn().then(setSaved).catch(() => {});
    const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
    setInstallTip(!standalone && /iPhone|iPad/.test(navigator.userAgent));
    const keep = () => saveApp().catch(() => {});
    if (document.readyState === 'complete') keep(); else addEventListener('load', keep, { once: true });
    return () => { removeEventListener('load', keep); m.remove(); map.current = null; };
  }, [showArea, loadTrails, choose]);

  useEffect(() => {
    document.documentElement.dataset.bright = bright ? '1' : '0';
  }, [bright]);

  useEffect(() => { showsMe.current = navigating && tools.gps; }, [navigating, tools.gps]);

  // Position, compass and keeping the screen awake only run while navigating.
  useEffect(() => {
    if (!navigating) return undefined;
    let watch;
    if ('geolocation' in navigator) {
      watch = navigator.geolocation.watchPosition(({ coords, timestamp }) => {
        const next = { at: [coords.longitude, coords.latitude], accuracy: coords.accuracy, time: timestamp };
        live.current.pos = next;
        setFix(next);
        setProblem(null);
      }, (e) => setProblem(e.code), { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
    } else setProblem(2);

    const stopHeading = watchHeading(AREA.declination, (h) => {
      const old = live.current.heading;
      live.current.heading = old == null ? h : norm(old + turn(old, h) * 0.25);
    });

    let lock;
    const wake = async () => {
      if (document.visibilityState !== 'visible') return;
      try { lock = await navigator.wakeLock?.request('screen'); } catch { /* low battery mode */ }
    };
    wake();
    document.addEventListener('visibilitychange', wake);
    const clock = setInterval(() => {
      setNow(Date.now());
      setHeading(live.current.heading == null ? null : Math.round(live.current.heading) % 360);
    }, 200);
    return () => {
      if (watch != null) navigator.geolocation.clearWatch(watch);
      stopHeading();
      clearInterval(clock);
      document.removeEventListener('visibilitychange', wake);
      lock?.release?.().catch(() => {});
    };
  }, [navigating, round]);

  // Draw the marker and move the map with the walker.
  useEffect(() => {
    if (!navigating) return undefined;
    const m = map.current;
    if (!m) return undefined;
    let shownFix = null;
    let last = '';
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick = () => {
      const { pos, heading: h, touching } = live.current;
      const mk = marker.current;
      if (!pos || !tools.gps || !tools.map) {
        mk.remove();
        m.getSource('you')?.setData(EMPTY);
        shownFix = null;
        return;
      }
      mk.setLngLat(pos.at).setRotation(h ?? 0).addTo(m);
      mk.getElement().dataset.facing = h == null ? '0' : '1';
      if (shownFix !== pos) { shownFix = pos; m.getSource('you')?.setData(circle(pos.at, Math.min(pos.accuracy, 2000))); }
      if (!following || touching || m.isZooming()) return;
      const ahead = tools.turn && h != null;
      const view = { center: pos.at, bearing: ahead ? h : 0, pitch: ahead ? 50 : 0 };
      const mark = [pos.at[0].toFixed(6), pos.at[1].toFixed(6), Math.round(view.bearing), view.pitch].join();
      if (mark === last) return;
      const first = last === '';
      last = mark;
      if (first) view.zoom = Math.max(m.getZoom(), 17);
      m.easeTo({ ...view, padding: { top: ahead ? 260 : 110, bottom: 170, left: 0, right: 0 }, duration: calm ? 0 : first ? 700 : 240, easing: (t) => t });
    };
    tick();
    const timer = setInterval(tick, 220);
    return () => clearInterval(timer);
  }, [navigating, tools, following]);

  const start = async () => {
    await askForCompass();
    setTools(ALL_ON);
    setFollowing(true);
    setProblem(null);
    setScreen('nav');
    choose(null);
  };
  const end = () => {
    setScreen('home');
    choose(null);
    setFix(null);
    live.current.pos = null;
    live.current.heading = null;
    marker.current?.remove();
    map.current?.getSource('you')?.setData(EMPTY);
    showArea();
  };
  const flip = (key) => {
    setTools((t) => ({ ...t, [key]: !t[key] }));
    if (key === 'gps' && tools.gps) map.current?.easeTo({ bearing: 0, pitch: 0, zoom: 15, center: AREA.center, duration: 0 });
    if (key === 'gps' && !tools.gps) setFollowing(true);
  };
  const lost = () => {
    choose(null);
    setTools(ALL_ON);
    setFollowing(true);
    setSheet('lost');
  };
  const flipBright = () => {
    const next = !bright;
    setBright(next);
    store.set('bright', next ? '1' : '0');
    map.current?.setStyle(mapStyle(next), { diff: false });
  };
  const save = async () => {
    setSaveProblem('');
    setSaving(0);
    try {
      setSaved(await saveArea(setSaving));
      await saveApp();
    } catch {
      setSaved(null);
      setSaveProblem('That didn’t finish. Check your signal and try again.');
    }
    setSaving(null);
  };
  const pickFromList = (t) => {
    choose(t);
    const m = map.current;
    if (!m) return;
    const box2 = t.line.geometry.coordinates.reduce((b, c) => b.extend(c), new maplibregl.LngLatBounds());
    setFollowing(false);
    m.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
    m.fitBounds(box2, { padding: { top: 130, bottom: Math.min(430, innerHeight * 0.52), left: 40, right: 40 }, maxZoom: 17, bearing: 0, pitch: 0, animate: !matchMedia('(prefers-reduced-motion: reduce)').matches });
  };
  const place = fix && `${fix.at[1].toFixed(5)}, ${fix.at[0].toFixed(5)}`;
  const share = async () => {
    const text = `I’m at ${place} https://maps.apple.com/?ll=${fix.at[1].toFixed(5)},${fix.at[0].toFixed(5)}&q=My%20position`;
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2500); }
    } catch { /* the person closed the share menu */ }
  };

  const age = fix ? Math.max(0, now - fix.time) : 0;
  const stale = age > 20000;
  const away = fix ? meters(fix.at, AREA.center) : 0;
  const far = away > 2500;
  const trailSheet = sheet === 'trail' && picked
    ? <TrailCard trail={picked} nearStart={picked.nearStart} from={navigating && tools.gps && fix && !far ? metersTo(picked, fix.at) : null} onList={() => { choose(null); setSheet('list'); }} onClose={() => choose(null)} />
    : sheet === 'list' ? <TrailList trails={trails} failed={trailsFailed} onPick={pickFromList} onRetry={loadTrails} onClose={() => setSheet(null)} /> : null;
  const facing = heading == null ? null : `${heading}° ${wind(heading)}`;
  let top, detail;
  if (problem === 1) [top, detail] = ['Location is off', LOCATION_HELP[1]];
  else if (!tools.gps) [top, detail] = [tools.compass && facing ? `Facing ${facing}` : 'Position hidden', tools.map ? 'Work out where you are from the map.' : 'No map, no marker. Trust your compass.'];
  else if (!fix) [top, detail] = ['Finding you', problem ? LOCATION_HELP[problem] : 'This can take a moment. Open sky helps.'];
  else {
    top = tools.compass && facing ? `Facing ${facing}` : 'You’re on the map';
    detail = stale ? `Last position was ${Math.round(age / 1000)} seconds ago` : `GPS is good to about ${distanceText(fix.accuracy)}`;
  }

  return (
    <main className="app">
      <div ref={box} className="map" style={{ visibility: navigating && !tools.map ? 'hidden' : 'visible' }} role="region" aria-label={`Map of ${AREA.name}`} />

      {!navigating && (
        <>
          <header className="head">
            <h1>{AREA.name}</h1>
            <p>{AREA.place}</p>
          </header>
          {trailSheet ? <section className="sheet" aria-label="Trail details">{trailSheet}</section> : (
          <section className="sheet" aria-label="Get ready">
            {mapProblem && <p className="warn" role="status">{mapProblem}</p>}
            <div className="key" aria-label="Map key">
              <span><i className="k-paved" />Paved</span><span><i className="k-dirt" />Dirt</span><span><i className="k-water" />River</span><span><i className="k-end" />Trail ends</span>
            </div>
            <p className="note">Tap a trail for details. Some paths here may not be official, so stay on the marked ones.</p>
            {installTip && <p className="note"><b>First:</b> tap Share, then Add to Home Screen. Open it from there, then save the area.</p>}
            <button type="button" className="btn main" onClick={start}>Start</button>
            <div className="pair">
              <button type="button" className="btn" onClick={() => { setSheet('list'); if (!trails) loadTrails(); }}>All trails</button>
              <button type="button" className="btn" onClick={save} disabled={saving != null}>
                {saving != null ? `Saving ${Math.round(saving * 100)}%` : saved ? 'Save again' : 'Save for offline'}
              </button>
            </div>
            {saved && saving == null && <p className="note soft">Saved on this phone for use without signal.</p>}
            {saveProblem && <p className="warn" role="alert">{saveProblem}</p>}
            <Credit />
          </section>
          )}
        </>
      )}

      {navigating && (
        <>
          <div className="banner" role="status">
            <strong>{top}</strong>
            <span>{detail}</span>
            {problem === 1 && <button type="button" className="btn small" onClick={() => { setProblem(null); setRound((r) => r + 1); }}>Try again</button>}
          </div>
          {tools.compass && tools.map && problem !== 1 && <div className="corner"><Dial heading={heading} /></div>}
          {tools.compass && !tools.map && (
            <div className="middle"><Dial heading={heading} big /><b>{facing || 'No compass reading'}</b>
              {!facing && <p>Move your phone in a figure eight. If nothing changes, end and tap Start again to allow the compass.</p>}</div>
          )}
          {!tools.compass && !tools.map && <div className="middle"><p>No map and no compass. Look around and trust your sense of direction.</p></div>}

          {!sheet && (
            <div className="chips">
              {tools.map && far && tools.gps && <button type="button" className="chip" onClick={() => { setFollowing(false); showArea(); }}>{distanceText(away)} from {AREA.name}</button>}
              {tools.map && tools.gps && fix && !following && <button type="button" className="chip go" onClick={() => setFollowing(true)}>Back to me</button>}
            </div>
          )}

          <section className="sheet" aria-label={sheet === 'tools' ? 'Navigation tools' : sheet === 'lost' ? 'Where you are' : trailSheet ? 'Trail details' : 'Controls'}>
            {!sheet && tools.map && <Credit />}
            {trailSheet}
            {sheet === 'tools' && (
              <>
                <h2>Navigation tools</h2>
                {TOOLS.map(([key, label, about]) => (
                  <button key={key} type="button" className="row" role="switch" aria-checked={tools[key]} onClick={() => flip(key)}>
                    <span>{label}<small>{about}</small></span><i className="switch" aria-hidden="true" />
                  </button>
                ))}
                <button type="button" className="row" role="switch" aria-checked={bright} onClick={flipBright}>
                  <span>Bright screen<small>Easier to read in the sun</small></span><i className="switch" aria-hidden="true" />
                </button>
              </>
            )}
            {sheet === 'lost' && (
              <>
                <h2>{fix ? 'You are here' : 'Finding you'}</h2>
                {fix
                  ? <><p className="coords">{place}</p><p>{stale ? `From ${Math.round(age / 1000)} seconds ago, good` : 'Good'} to about {distanceText(fix.accuracy)}. Every tool is back on.</p></>
                  : <p>{LOCATION_HELP[problem] || 'Stand still somewhere open. Every tool is back on.'}</p>}
                <p>In an emergency, call 911 and read out those two numbers.</p>
                <div className="pair">
                  <a className="btn" href="tel:911">Call 911</a>
                  <button type="button" className="btn" onClick={share} disabled={!fix}>{copied ? 'Copied' : 'Share position'}</button>
                </div>
              </>
            )}
            {trailSheet ? null : sheet
              ? <button type="button" className="btn light" onClick={() => setSheet(null)}>Done</button>
              : (
                <div className="trio">
                  <button type="button" className="btn light" onClick={() => setSheet('tools')}>Tools</button>
                  <button type="button" className="btn" onClick={lost}>I’m lost</button>
                  <button type="button" className="btn main" onClick={end}>End</button>
                </div>
              )}
          </section>
        </>
      )}
    </main>
  );
}
