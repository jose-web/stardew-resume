// @ts-nocheck — plantilla: __PRECACHE__ se sustituye al compilar (integrations/pwa.mjs).
/* Service worker de Stardew Resume.
 * Plantilla: integrations/pwa.mjs la copia a dist/sw.js al compilar, sustituyendo
 * __VERSION__ y __PRECACHE__ por la versión del build y la lista de ficheros a precargar.
 *
 * - Precarga (instalación): todas las páginas, el CSS/JS, el manifiesto, los iconos y los datos
 *   (todo o nada), y además todos los assets: hojas de sprites, edificios y fondos de los mapas
 *   (~16 MB). Estos van en su propia caché, que se conserva entre versiones: cada fichero lleva un
 *   resumen de su contenido y solo se descargan los nuevos o cambiados. Si alguno falla, la app se
 *   instala igual y se guarda la primera vez que se vea.
 * - Páginas: red primero (para tener siempre la última versión) y, sin conexión, la copia guardada.
 * - Sprites y fondos de mapa (assets/): caché primero.
 * - Fuentes de Google: caché primero, con actualización en segundo plano.
 * - API de GitHub y partida de ejemplo: solo red (no tiene sentido servirlas viejas).
 */
const VERSION = '__VERSION__';
const PRECACHE = __PRECACHE__;
/** Ruta → resumen de su contenido. */
const ASSETS = __ASSETS__;

const SHELL_CACHE = `shell-${VERSION}`;
const ASSET_CACHE = 'assets-v1';
const RUNTIME_CACHE = 'runtime-v1';
const RUNTIME_MAX_ENTRIES = 400;
/** Descargas de assets a la vez durante la instalación. */
const ASSET_CONCURRENCY = 6;

const scope = new URL(self.registration.scope);
const OFFLINE_FALLBACK = new URL('es/game-info/', scope).href;
/** Entrada de ASSET_CACHE con los resúmenes de lo que ya está guardado. */
const REVISIONS_KEY = new URL('__asset-revisions__', scope).href;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then(cache => cache.addAll(PRECACHE.map(path => new URL(path, scope).href)))
      .then(syncAssets)
      .then(() => self.skipWaiting()),
  );
});

/**
 * Deja ASSET_CACHE igual que ASSETS: descarga los que faltan o han cambiado (su resumen no coincide
 * con el guardado) y borra los que ya no existen. Un fallo no para la instalación: ese fichero se
 * queda sin resumen y se vuelve a intentar en la próxima versión (o se guarda al verlo).
 */
async function syncAssets() {
  const cache = await caches.open(ASSET_CACHE);
  const runtime = await caches.open(RUNTIME_CACHE);
  const stored = await cache.match(REVISIONS_KEY).then(r => (r ? r.json() : {})).catch(() => ({}));
  const saved = {};
  for (const path of Object.keys(stored)) {
    if (!(path in ASSETS)) await cache.delete(new URL(path, scope).href);
  }
  const pending = Object.entries(ASSETS).filter(([path, revision]) => {
    if (stored[path] !== revision) return true;
    saved[path] = revision;
    return false;
  });
  const save = () => cache.put(REVISIONS_KEY, new Response(JSON.stringify(saved), { headers: { 'Content-Type': 'application/json' } }));
  let sinceSave = 0;
  async function worker() {
    while (pending.length) {
      const [path, revision] = pending.shift();
      const url = new URL(path, scope).href;
      try {
        const response = await fetch(url, { cache: 'no-cache' });
        if (!response.ok) continue;
        await cache.put(url, response);
        await runtime.delete(url);
        saved[path] = revision;
        // Se apunta de vez en cuando: si el navegador corta la instalación, no se repite todo.
        if (++sinceSave >= 25) { sinceSave = 0; await save(); }
      } catch {
        // Sin red o error: se queda sin guardar.
      }
    }
  }
  await Promise.all(Array.from({ length: ASSET_CONCURRENCY }, worker));
  await save();
}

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

  if (url.hostname.endsWith('fonts.googleapis.com') || url.hostname.endsWith('fonts.gstatic.com')) {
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
  // Primero los assets precargados (siempre la versión al día) y luego el resto de cachés.
  const cached = await (await caches.open(ASSET_CACHE)).match(request, { ignoreSearch: true })
    ?? await caches.match(request, { ignoreSearch: true });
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
