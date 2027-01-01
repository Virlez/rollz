const SERVICE_WORKER_VERSION = new URL(self.location.href).searchParams.get('v') || 'dev';
const CACHE_NAME = `rollz-shell-${SERVICE_WORKER_VERSION}`;
const REQUIRED_APP_SHELL = [
  './',
  './index.html',
  './vendor/rollz-core/js/browser.mjs',
  './vendor/rollz-core/js/adapter.mjs',
  './vendor/rollz-core/pkg/rollz_core.js',
  './vendor/rollz-core/pkg/rollz_core_bg.wasm',
  './js/constants.js',
  './js/dice-palette.js',
  './js/dom.js',
  './js/engine.js',
  './js/favorites.js',
  './js/favorites-controller.js',
  './js/favorites-modal.js',
  './js/roll-mode.js',
  './js/roll-service.js',
  './js/history.js',
  './js/i18n.js',
  './js/parser.js',
  './js/render.js',
  './js/state.js',
  './js/ui.js',
  './js/app.js',
];

const OPTIONAL_APP_SHELL = [
  './manifest.webmanifest',
  './favicon.svg',
  './og-image.svg',
  './css/styles.css',
  './css/base.css',
  './css/layout.css',
  './css/builder.css',
  './css/results.css',
  './css/history.css',
  './css/favorites.css',
  './css/states.css',
  './css/responsive.css',
  './icons/flag-fr.svg',
  './icons/flag-gb.svg',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './fonts/cinzel-400.ttf',
  './fonts/cinzel-600.ttf',
  './fonts/cinzel-700.ttf',
  './fonts/inter-300.ttf',
  './fonts/inter-400.ttf',
  './fonts/inter-500.ttf',
  './fonts/inter-600.ttf'
];

function versionedAsset(path) {
  return /\.(css|js|mjs|wasm|webmanifest|svg|png|ttf)$/.test(path)
    ? `${path}?v=${SERVICE_WORKER_VERSION}`
    : path;
}

async function precacheAsset(cache, path) {
  const request = new Request(versionedAsset(path), { cache: 'reload' });
  const response = await fetch(request);

  if (!response.ok) {
    throw new Error(`Failed to precache ${path}: ${response.status}`);
  }

  await cache.put(request, response.clone());
}

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async cache => {
        await Promise.all(REQUIRED_APP_SHELL.map(path => precacheAsset(cache, path)));
        await Promise.allSettled(OPTIONAL_APP_SHELL.map(path => precacheAsset(cache, path)));
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys
        .filter(key => key.startsWith('rollz-shell-') && key !== CACHE_NAME)
        .map(key => caches.delete(key))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (url.origin === 'https://www.random.org') {
    event.respondWith(fetch(request));
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
    return;
  }

  if (url.origin === self.location.origin) {
    if (isAppShellAsset(url)) {
      event.respondWith(networkFirst(request));
      return;
    }

    event.respondWith(cacheFirst(request));
  }
});

function isAppShellAsset(url) {
  return /\.(css|js|html|webmanifest)$/.test(url.pathname);
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cachedResponse = await cache.match(request, { ignoreSearch: true });
  if (cachedResponse?.ok) return cachedResponse;
  if (cachedResponse) await cache.delete(request, { ignoreSearch: true });

  const networkResponse = await fetch(request);
  if (networkResponse.ok) await cache.put(request, networkResponse.clone()).catch(() => {});
  return networkResponse;
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = async () => {
    const response = await cache.match(request, { ignoreSearch: true });
    if (response?.ok) return response;
    if (request.mode === 'navigate') return cache.match('./index.html', { ignoreSearch: true });
  };
  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      await cache.put(request, networkResponse.clone()).catch(() => {});
      return networkResponse;
    }
    return await cached() || networkResponse;
  } catch {
    return await cached() || Response.error();
  }
}
