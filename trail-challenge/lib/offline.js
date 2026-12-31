/** Saves the app's own files, so page and files always come from the same version. */
export async function saveApp() {
  if (!('serviceWorker' in navigator) || !('caches' in globalThis)) return false;
  await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const page = await fetch('/', { cache: 'no-cache' });
  if (!page.ok) return false;
  const html = await page.clone().text();
  const files = new Set(html.match(/\/_next\/static\/[^"'\\ )]+/g) || []);
  performance.getEntriesByType('resource').forEach(({ name }) => {
    const u = new URL(name);
    if (u.origin === location.origin && u.pathname.startsWith('/_next/static/')) files.add(u.pathname + u.search);
  });
  const cache = await caches.open('shell-v1');
  await Promise.all([...files].map(async (f) => {
    if (await cache.match(f)) return;
    const r = await fetch(f);
    if (!r.ok) throw new Error(`Could not save ${f}`);
    await cache.put(f, r);
  }));
  await cache.put('/', page);
  return true;
}
