// Keeps the whole game available offline. Raise VERSION with every release.
const VERSION = 'nine-windows-1.0.1', W = 'heron salmon stag moth owl hare fox raven serpent ram crab scarab'.split(' ');
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'vendor/three.min.js', 'assets/seeds.json', 'assets/icon-192.png', 'assets/windows/light.json', 'assets/nave/map.json',
  ...'game stage sound layout data engine store modes solver worker'.split(' ').map(f => `src/${f}.js`), ...W.map(w => `assets/windows/${w}.webp`), ...'ruby sapphire emerald amber amethyst clear bless back'.split(' ').map(c => `assets/cards/${c}.webp`),
  ...['portrait', 'landscape'].flatMap(v => ['moon', 'lights', 'wax'].map(p => `assets/nave/${v}-${p}.webp`)), 'assets/fonts/grenze-gotisch-latin-wght-normal.woff2', ...[400, 500, 700].map(w => `assets/fonts/alegreya-sans-latin-${w}-normal.woff2`)];
addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('nine-windows-') && x !== VERSION).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); });
