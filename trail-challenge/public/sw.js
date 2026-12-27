// Keeps a complete copy of the app on the phone so it opens without signal.
// The page itself decides what goes in (see lib/offline.js).
const SHELL = 'shell-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function openPage(request) {
  const saved = await caches.match('/', { cacheName: SHELL });
  if (!saved) return fetch(request);
  // On a weak signal, don't leave someone staring at a blank screen.
  const slow = new Promise((resolve) => setTimeout(() => resolve(saved.clone()), 2500));
  const fresh = fetch(request).then((r) => (r.ok ? r : saved.clone())).catch(() => saved.clone());
  return Promise.race([fresh, slow]);
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    if (url.pathname === '/') e.respondWith(openPage(e.request));
    return;
  }
  e.respondWith(caches.match(e.request, { cacheName: SHELL }).then((hit) => hit || fetch(e.request)));
});
