/* Service worker de Stardew Resume.
 * Plantilla: integrations/pwa.mjs la copia a dist/sw.js al compilar, sustituyendo
 * __VERSION__ y __PRECACHE__ por la versión del build y la lista de ficheros a precargar.
 *
 * - Precarga (instalación): todas las páginas, el CSS/JS, el manifiesto, los iconos, los datos
 *   y los retratos de los vecinos.
 * - Páginas: red primero (para tener siempre la última versión) y, sin conexión, la copia guardada.
 * - Sprites y fondos de mapa (assets/): caché primero; se guardan la primera vez que se ven.
 * - Fuentes de Google: caché primero, con actualización en segundo plano.
 * - API de GitHub y partida de ejemplo: solo red (no tiene sentido servirlas viejas).
 */
const VERSION = '16f34cbed2a2';
const PRECACHE = [
  "404.html",
  "_astro/Farmer.Bb1oXhJf.js",
  "_astro/GingerIsland.DUVQ3pVH.js",
  "_astro/Hearts.DeEn_AFb.js",
  "_astro/ItemSearch.DmGwS_bK.js",
  "_astro/Layout.DuRA0RlW.css",
  "_astro/Layout.astro_astro_type_script_index_0_lang.DXH19Tgv.js",
  "_astro/MapPage.BhAtFPdY.js",
  "_astro/OpenFarmMap.Dns3e-B-.js",
  "_astro/Perfection.p8K7p5Ye.js",
  "_astro/PopupStack.C1u1MqGz.js",
  "_astro/Quests.BxFJYijv.js",
  "_astro/SkullCavern.BmaUs7Kc.js",
  "_astro/Social.Cy7LmucQ.js",
  "_astro/SocialSummary.CDoBhLFZ.js",
  "_astro/animate.D1SLsG5t.js",
  "_astro/client.CXv-oKNk.js",
  "_astro/client.D8Ywyqld.js",
  "_astro/context.Dw4v81QG.js",
  "_astro/easing.DgqSE1Af.js",
  "_astro/format.eGN2ydaN.js",
  "_astro/locations.CW5NRUue.js",
  "_astro/map-export.C6bt2nps.js",
  "_astro/motion.8leBFs0g.js",
  "_astro/npc.DLWwIKbX.js",
  "_astro/progress.3D7KNGyf.js",
  "_astro/save-game.DvI6PAHr.js",
  "_astro/transition.CigeZlpg.js",
  "assets/data/gift-tastes.json",
  "assets/logo.png",
  "assets/npc/Abigail.png",
  "assets/npc/Alex.png",
  "assets/npc/Birdie.png",
  "assets/npc/Caroline.png",
  "assets/npc/Clint.png",
  "assets/npc/Demetrius.png",
  "assets/npc/Dwarf.png",
  "assets/npc/Elliott.png",
  "assets/npc/Emily.png",
  "assets/npc/Evelyn.png",
  "assets/npc/George.png",
  "assets/npc/Gourmand.png",
  "assets/npc/Governor.png",
  "assets/npc/Gunther.png",
  "assets/npc/Gus.png",
  "assets/npc/Haley.png",
  "assets/npc/Harvey.png",
  "assets/npc/Henchman.png",
  "assets/npc/Jas.png",
  "assets/npc/Jodi.png",
  "assets/npc/Kent.png",
  "assets/npc/Krobus.png",
  "assets/npc/Leah.png",
  "assets/npc/Leo.png",
  "assets/npc/Lewis.png",
  "assets/npc/Linus.png",
  "assets/npc/Marcello.png",
  "assets/npc/Marlon.png",
  "assets/npc/Marnie.png",
  "assets/npc/Maru.png",
  "assets/npc/Morris.png",
  "assets/npc/MrQi.png",
  "assets/npc/Pam.png",
  "assets/npc/Penny.png",
  "assets/npc/Pierre.png",
  "assets/npc/Robin.png",
  "assets/npc/SafariGuy.png",
  "assets/npc/Sam.png",
  "assets/npc/Sandy.png",
  "assets/npc/Sebastian.png",
  "assets/npc/Shane.png",
  "assets/npc/Vincent.png",
  "assets/npc/Willy.png",
  "assets/npc/Wizard.png",
  "assets/npc/child-baby-dark.png",
  "assets/npc/child-baby.png",
  "assets/npc/child-boy-dark.png",
  "assets/npc/child-boy.png",
  "assets/npc/child-girl-dark.png",
  "assets/npc/child-girl.png",
  "en/farmer/",
  "en/game-info/",
  "en/ginger-island/",
  "en/",
  "en/items/",
  "en/map/",
  "en/perfection/",
  "en/skull-cavern/",
  "en/social/",
  "es/farmer/",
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
