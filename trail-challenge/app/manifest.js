export default function manifest() {
  return {
    name: 'Trail Challenge',
    short_name: 'Trail',
    description: 'Find your way with as much or as little help as you like.',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0E1513',
    theme_color: '#0E1513',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
