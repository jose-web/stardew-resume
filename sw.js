/* Service worker de Stardew Resume.
 * Plantilla: integrations/pwa.mjs la copia a dist/sw.js al compilar, sustituyendo
 * __VERSION__ y __PRECACHE__ por la versión del build y la lista de ficheros a precargar.
 *
 * - Precarga (instalación): todas las páginas, el CSS/JS, el manifiesto, los iconos y los datos.
 * - Páginas: red primero (para tener siempre la última versión) y, sin conexión, la copia guardada.
 * - Sprites y fondos de mapa (assets/): caché primero; se guardan la primera vez que se ven.
 * - Retratos de vecinos y fuentes de Google: caché primero, con actualización en segundo plano.
 * - API de GitHub y partida de ejemplo: solo red (no tiene sentido servirlas viejas).
 */
const VERSION = 'a3750e2d776b';
const PRECACHE = [
  "404.html",
  "_astro/GingerIsland.B3RLnof_.js",
  "_astro/Hearts.B37lEcwO.js",
  "_astro/ItemSearch.VA-m7smm.js",
  "_astro/Layout.DzRn7Az2.css",
  "_astro/Layout.astro_astro_type_script_index_0_lang.DBvxsjUo.js",
  "_astro/MapPage.DZQaYb91.js",
  "_astro/OpenFarmMap.Dj8g8L5t.js",
  "_astro/Perfection.BPilh953.js",
  "_astro/PopupStack.vG2X4KFD.js",
  "_astro/Quests.DUZ0DyHN.js",
  "_astro/SkullCavern.D2GWWc_D.js",
  "_astro/Social.BUFLSTLw.js",
  "_astro/SocialSummary.BfMbWNlo.js",
  "_astro/animate.D1SLsG5t.js",
  "_astro/client.CtOS8MS5.js",
  "_astro/client.XTf696r-.js",
  "_astro/context.C2rXEVs8.js",
  "_astro/easing.DgqSE1Af.js",
  "_astro/format.eGN2ydaN.js",
  "_astro/item-names.CYJhxHMx.js",
  "_astro/motion.8leBFs0g.js",
  "_astro/paths.q3ixsxcG.js",
  "_astro/progress.DC3RckYu.js",
  "_astro/save-game.GCyNIPIB.js",
  "_astro/transition.CwegXFey.js",
  "assets/data/gift-tastes.json",
  "assets/logo.png",
  "en/game-info/",
  "en/ginger-island/",
  "en/",
  "en/items/",
  "en/map/",
  "en/perfection/",
  "en/skull-cavern/",
  "en/social/",
  "es/game-info/",
  "es/ginger-island/",
  "es/",
  "es/items/",
  "es/map/",
  "es/perfection/",
  "es/skull-cavern/",
  "es/social/",
  "favicon.ico",
  "favicon.svg",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/icon-maskable.svg",
  "icons/icon.svg",
  "./",
  "manifest.webmanifest"
];

const SHELL_CACHE = `shell-${VERSION}`;
const RUNTIME_CACHE = 'runtime-v1';
const RUNTIME_MAX_ENTRIES = 400;

const scope = new URL(self.registration.scope);
const OFFLINE_FALLBACK = new URL('es/game-info/', scope).href;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then(cache => cache.addAll(PRECACHE.map(path => new URL(path, scope).href)))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(key => key.startsWith('shell-') && key !== SHELL_CACHE)
        .map(key => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Nunca desde caché: estrellas de GitHub y la partida de ejemplo.
  if (url.hostname === 'api.github.com' || url.pathname.endsWith('/VILLADORITA_300816129')) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(request));
    return;
  }

  if (url.origin === scope.origin && url.pathname.startsWith(scope.pathname)) {
    // JavaScript: red primero y caché sin conexión. Servido desde la caché del SW, Chromium
    // aborta las transiciones entre páginas («ViewTransition opt-in disabled»); comprobado.
    if (url.pathname.endsWith('.js')) {
      event.respondWith(networkFirstAsset(request));
      return;
    }
    // Resto (CSS con hash, iconos, sprites, datos): caché primero.
    event.respondWith(cacheFirst(request));
    return;
  }

  if (url.hostname === 'upload.farm' || url.hostname.endsWith('fonts.googleapis.com') || url.hostname.endsWith('fonts.gstatic.com')) {
    event.respondWith(staleWhileRevalidate(request));
  }
});

async function networkFirstPage(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(SHELL_CACHE);
      // Sin la query: /es/map/?location=Town y /es/map/ son la misma página.
      cache.put(stripSearch(request.url), response.clone());
    }
    return response;
  } catch (error) {
    const cached = await caches.match(stripSearch(request.url), { ignoreSearch: true })
      ?? await caches.match(OFFLINE_FALLBACK);
    if (cached) return cached;
    throw error;
  }
}

async function networkFirstAsset(request) {
  try {
    return await fetch(request);
  } catch (error) {
    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;
    throw error;
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request, { ignoreSearch: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) putRuntime(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request) {
  const cached = await caches.match(request);
  const network = fetch(request)
    .then(response => {
      // Las respuestas «opaque» (imágenes de otro dominio sin CORS) también sirven para pintarlas.
      if (response.ok || response.type === 'opaque') putRuntime(request, response.clone());
      return response;
    })
    .catch(() => cached);
  return cached ?? network;
}

async function putRuntime(request, response) {
  const cache = await caches.open(RUNTIME_CACHE);
  await cache.put(request, response);
  // Límite sencillo: si se pasa, borra las entradas más antiguas.
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - RUNTIME_MAX_ENTRIES))) await cache.delete(key);
}

function stripSearch(href) {
  const url = new URL(href);
  url.search = '';
  url.hash = '';
  return url.href;
}
