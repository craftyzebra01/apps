import { AREA } from './area';
import { tilesFor } from './geo';

// Map data comes from OpenFreeMap. Its terms allow a user-started download of
// up to 3,000 tiles and 50 MB, with at most 4 requests at a time.
const HOST = 'https://tiles.openfreemap.org';
const CACHE = `area-${AREA.id}-v1`;
const FONTS = ['Noto Sans Regular', 'Noto Sans Bold'];
const RANGES = ['0-255', '8192-8447'];
const MAX_BYTES = 50 * 1024 * 1024;
const key = (path) => `/saved-map/${path}`;

let template;
function tileTemplate() {
  template ||= fetch(`${HOST}/planet`).then((r) => {
    if (!r.ok) throw new Error(`Map service answered ${r.status}`);
    return r.json();
  }).then((j) => j.tiles[0]).catch((e) => { template = undefined; throw e; });
  return template;
}

async function download(path, signal) {
  const [kind, a, b, c] = path.split('/');
  const url = kind === 'tile'
    ? (await tileTemplate()).replace('{z}', a).replace('{x}', b).replace('{y}', c)
    : `${HOST}/fonts/${encodeURIComponent(a)}/${b}.pbf`;
  const r = await fetch(url, { signal });
  if (r.status === 204 || r.status === 404) return new ArrayBuffer(0);
  if (!r.ok) throw new Error(`Map service answered ${r.status}`);
  return r.arrayBuffer();
}

async function fromPhone(path) {
  if (!('caches' in globalThis)) return null;
  const hit = await caches.match(key(path), { cacheName: CACHE });
  return hit ? hit.arrayBuffer() : null;
}

/** One piece of map data: the saved copy if there is one, otherwise the network. */
export async function mapData(path, signal) {
  return (await fromPhone(path)) ?? download(path, signal);
}

/** MapLibre asks for trail://… addresses. */
export async function mapProtocol({ url }, abort) {
  const path = decodeURIComponent(url.replace('trail://', ''));
  return { data: await mapData(path, abort.signal) };
}

export async function savedOn() {
  if (!('caches' in globalThis)) return null;
  const hit = await caches.match(key('done'), { cacheName: CACHE });
  return hit ? (await hit.json()).at : null;
}

export async function saveArea(onProgress) {
  const paths = [
    ...tilesFor(AREA.save, 9, 14).map((t) => `tile/${t.join('/')}`),
    ...FONTS.flatMap((f) => RANGES.map((r) => `font/${f}/${r}`)),
  ];
  const cache = await caches.open(CACHE);
  await cache.delete(key('done'));
  let next = 0, done = 0, bytes = 0;
  const worker = async () => {
    while (next < paths.length) {
      const path = paths[next++];
      const data = await download(path);
      bytes += data.byteLength;
      if (bytes > MAX_BYTES) throw new Error('This area is too big to save');
      await cache.put(key(path), new Response(data));
      onProgress(++done / paths.length);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  const at = Date.now();
  await cache.put(key('done'), new Response(JSON.stringify({ at, bytes })));
  navigator.storage?.persist?.().catch(() => {});
  return at;
}
