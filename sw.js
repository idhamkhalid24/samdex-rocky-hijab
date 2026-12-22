// Network-first Service Worker for Samdex Display:
// - Online: always fetches latest files from GitHub Pages (no-cache) and updates cache automatically.
// - Offline: falls back to cached app shell so Samdex opens without internet.
// - Never touches IndexedDB or localStorage, and never intercepts external APIs (Supabase / Google TTS / Bot).

const CACHE_NAME = 'samdex-shell-v1';
const PRECACHE_URLS = [
  './',
  './index.html',
  './style.css',
  './script.js',
  './supabase.js',
  './qris_success.mp3',
  './markas_status.mp3',
];
const NETWORK_TIMEOUT_MS = 5000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        PRECACHE_URLS.map(async (url) => {
          const req = new Request(url, { cache: 'no-cache' });
          const res = await fetch(req);
          if (res && res.ok) {
            await cache.put(url, res);
          }
        })
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith('samdex-shell-') && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

async function fetchWithTimeout(request, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(request, { cache: 'no-cache', signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch (_) {
    return;
  }

  // Only handle same-origin app files; never intercept Supabase, Telegram proxy, or Google TTS.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js') || url.pathname === '/sw.js') return;
  if (url.pathname.includes('__shared_inbox/')) return;

  const isNavigate = req.mode === 'navigate';

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const fresh = await fetchWithTimeout(req, NETWORK_TIMEOUT_MS);
        if (fresh && fresh.ok) {
          cache.put(isNavigate ? './index.html' : req, fresh.clone()).catch(() => {});
          return fresh;
        }
        throw new Error('Non-OK response');
      } catch (err) {
        if (isNavigate) {
          const navMatch = (await cache.match('./index.html')) || (await cache.match('./'));
          if (navMatch) return navMatch;
        }
        const cached = await cache.match(req, { ignoreSearch: true });
        if (cached) return cached;
        throw err;
      }
    })()
  );
});
