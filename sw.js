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
const VERSION = '4b7a6b40451f';
const PRECACHE = [
  "404.html",
  "_astro/Farmer.Cv9eypKM.js",
  "_astro/GingerIsland.DzPUQy-R.js",
  "_astro/Hearts.BiWUy4Gv.js",
  "_astro/ItemIcon.bZzLTUHb.js",
  "_astro/ItemSearch.BpYdERkB.js",
  "_astro/JunimoChat.B2yEi3ka.js",
  "_astro/Layout.YKirfJwp.css",
  "_astro/Layout.astro_astro_type_script_index_0_lang.BsaLsivy.js",
  "_astro/MapPage.DX9abpza.js",
  "_astro/NpcIcon.BvGeZNs0.js",
  "_astro/OpenFarmMap.ty0TGf4K.js",
  "_astro/Perfection.7d35Zm2-.js",
  "_astro/PopupStack.D-ymb0rC.js",
  "_astro/Quests.kTh0iS-6.js",
  "_astro/SkullCavern.BbDvqpwZ.js",
  "_astro/Social.BNRKIn2e.js",
  "_astro/SocialSummary.BhWzcgey.js",
  "_astro/animate.D1SLsG5t.js",
  "_astro/chrome-ai.BdrSWZnv.js",
  "_astro/client.-4EZdb51.js",
  "_astro/client.B2MZzrJF.js",
  "_astro/context.DFKFMU6x.js",
  "_astro/easing.DgqSE1Af.js",
  "_astro/farmer.DpMQWNO1.js",
  "_astro/format.eGN2ydaN.js",
  "_astro/gift-taste-names.XVa87o5d.js",
  "_astro/gift-tastes.Bd-W0uDx.js",
  "_astro/locations.CW5NRUue.js",
  "_astro/map-export.jsdARi4q.js",
  "_astro/motion.8leBFs0g.js",
  "_astro/paths.CjfPAGrN.js",
  "_astro/preload-helper.DD7YJ785.js",
  "_astro/progress.DxqUkYVz.js",
  "_astro/save-game.BuwTb00P.js",
  "_astro/transition.BTDz_yRS.js",
  "assets/data/gift-tastes.json",
  "assets/logo.png",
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
/** Ruta → resumen de su contenido. */
const ASSETS = {
  "assets/.gitkeep": "e3b0c44298",
  "assets/atlas/extra.png": "cffb50cb51",
  "assets/atlas/furniture.png": "39127415a7",
  "assets/atlas/items.png": "002f5dce15",
  "assets/atlas/map-extras.png": "ccce5ca1eb",
  "assets/atlas/npc.png": "355fd5b6aa",
  "assets/atlas/pets.png": "d5c780e9a4",
  "assets/atlas/trees.png": "8328bb1f5a",
  "assets/building/Deluxe_Barn.png": "dab6fc2ac1",
  "assets/building/Deluxe_Coop.png": "655c2474e7",
  "assets/building/Farmhouse.png": "8bff180943",
  "assets/building/Fish_Pond.png": "2a31392118",
  "assets/building/Greenhouse.png": "94ef716a5a",
  "assets/building/Greenhouse_Broken.png": "4c8ccf1add",
  "assets/building/Mill.png": "3eb3b08a6e",
  "assets/building/Pet_Bowl.png": "1b886f3fa9",
  "assets/building/Shed.png": "95c16214c7",
  "assets/building/Shipping_Bin.png": "c3892c120d",
  "assets/building/Silo.png": "2da83071e4",
  "assets/farmer/accessories.png": "9b8ed9d30e",
  "assets/farmer/farmer_base.png": "3b823f23ba",
  "assets/farmer/farmer_girl_base.png": "75241dddf3",
  "assets/farmer/hairstyles.png": "014eb5e7f9",
  "assets/farmer/hairstyles2.png": "2ff8e51fee",
  "assets/farmer/pants.png": "2f79cc077a",
  "assets/farmer/shirts.png": "9adc183768",
  "assets/farmer/shoeColors.png": "dfae987109",
  "assets/farmer/skinColors.png": "c3716409ee",
  "assets/furniture/FreeCactuses.png": "609fb760a1",
  "assets/furniture/furniture.png": "55c2374b1f",
  "assets/furniture/furnitureFront.png": "99c7fdecb5",
  "assets/furniture/furniture_2.png": "2599140a9a",
  "assets/furniture/furniture_2Front.png": "a9814ee8a6",
  "assets/furniture/furniture_3.png": "2f7333c8df",
  "assets/furniture/furniture_3Front.png": "a8420545c3",
  "assets/furniture/joja_furniture.png": "d17f9e1c73",
  "assets/furniture/joja_furnitureFront.png": "58d7ffd660",
  "assets/furniture/junimo_furniture.png": "33e734bed2",
  "assets/furniture/junimo_furnitureFront.png": "88c95c572b",
  "assets/furniture/retro_furniture.png": "da113f0077",
  "assets/furniture/retro_furnitureFront.png": "00301d2bcc",
  "assets/furniture/wizard_furniture.png": "36817b5dfe",
  "assets/furniture/wizard_furnitureFront.png": "177abfbc1d",
  "assets/locations/.gitkeep": "01ba4719c8",
  "assets/locations/AbandonedJojaMart.webp": "f3f67d96ac",
  "assets/locations/AdventureGuild.webp": "99a3b00a8d",
  "assets/locations/AnimalShop.webp": "cc411c8897",
  "assets/locations/ArchaeologyHouse.webp": "feceb71d6e",
  "assets/locations/Backwoods_fall.webp": "8110c4a65b",
  "assets/locations/Backwoods_spring.webp": "9cb9c2a4fd",
  "assets/locations/Backwoods_summer.webp": "f4c492eda1",
  "assets/locations/Backwoods_winter.webp": "bd0a2ab6ac",
  "assets/locations/Barn.webp": "e7d5da4120",
  "assets/locations/Barn2.webp": "8147bc8ee6",
  "assets/locations/Barn3.webp": "f63e3a8dbf",
  "assets/locations/BathHouse_Entry.webp": "0885e1b758",
  "assets/locations/BathHouse_MensLocker.webp": "59734212a1",
  "assets/locations/BathHouse_Pool.webp": "6b7dfb4796",
  "assets/locations/BathHouse_WomensLocker.webp": "1559eab6dd",
  "assets/locations/Beach_fall.webp": "5b2d1762dc",
  "assets/locations/Beach_spring.webp": "9543ba3b6c",
  "assets/locations/Beach_summer.webp": "4a4a100611",
  "assets/locations/Beach_winter.webp": "e7297a8ea2",
  "assets/locations/Blacksmith.webp": "c8c8cb4ec6",
  "assets/locations/BoatTunnel.webp": "5ac33c219c",
  "assets/locations/BugLand.webp": "181db5485d",
  "assets/locations/BusStop_fall.webp": "9ef1065cbc",
  "assets/locations/BusStop_spring.webp": "c64e226712",
  "assets/locations/BusStop_summer.webp": "b0e3cbabb0",
  "assets/locations/BusStop_winter.webp": "32fd700887",
  "assets/locations/Caldera.webp": "f666dde2dd",
  "assets/locations/Cellar.webp": "84d9bd6a2f",
  "assets/locations/Club.webp": "0a4bec67b9",
  "assets/locations/CommunityCenter_Joja.webp": "c22141bb91",
  "assets/locations/CommunityCenter_Refurbished.webp": "46a21fe74c",
  "assets/locations/CommunityCenter_Ruins.webp": "8a121e6a45",
  "assets/locations/Coop.webp": "1204bece85",
  "assets/locations/Coop2.webp": "40eebd41a9",
  "assets/locations/Coop3.webp": "d95a792494",
  "assets/locations/Desert-Festival.webp": "336c8b405f",
  "assets/locations/Desert.webp": "5d856057b7",
  "assets/locations/ElliottHouse.webp": "036090283e",
  "assets/locations/FarmCave.webp": "4b097db15a",
  "assets/locations/FarmHouse.webp": "06ff85ffdd",
  "assets/locations/FarmHouse1.webp": "657cab991d",
  "assets/locations/FarmHouse2.webp": "7ce22cd044",
  "assets/locations/FarmHouse3.webp": "2cf337ed52",
  "assets/locations/Farm_Combat_fall.webp": "747abc6c47",
  "assets/locations/Farm_Combat_spring.webp": "e91e3f1b98",
  "assets/locations/Farm_Combat_summer.webp": "07e0593b89",
  "assets/locations/Farm_Combat_winter.webp": "d950443eb7",
  "assets/locations/Farm_Fishing_fall.webp": "58a58c7f1a",
  "assets/locations/Farm_Fishing_spring.webp": "05a9a28041",
  "assets/locations/Farm_Fishing_summer.webp": "0b307e2c5c",
  "assets/locations/Farm_Fishing_winter.webp": "4055c53f2d",
  "assets/locations/Farm_Foraging_fall.webp": "507eaff9a9",
  "assets/locations/Farm_Foraging_spring.webp": "a0c33b4555",
  "assets/locations/Farm_Foraging_summer.webp": "26b1d603a3",
  "assets/locations/Farm_Foraging_winter.webp": "72a704b77f",
  "assets/locations/Farm_FourCorners_fall.webp": "3eecd0fd29",
  "assets/locations/Farm_FourCorners_spring.webp": "7af18bf237",
  "assets/locations/Farm_FourCorners_summer.webp": "e9e0ffab96",
  "assets/locations/Farm_FourCorners_winter.webp": "c9bedeae60",
  "assets/locations/Farm_Island_fall.webp": "9646738eeb",
  "assets/locations/Farm_Island_spring.webp": "d51b5beb3a",
  "assets/locations/Farm_Island_summer.webp": "6d952d751d",
  "assets/locations/Farm_Island_winter.webp": "88ce4fdfda",
  "assets/locations/Farm_Mining_fall.webp": "b71bb71542",
  "assets/locations/Farm_Mining_spring.webp": "42923ac7cd",
  "assets/locations/Farm_Mining_summer.webp": "d408d5c7ec",
  "assets/locations/Farm_Mining_winter.webp": "784c349df1",
  "assets/locations/Farm_Ranching_fall.webp": "ae0c9dc900",
  "assets/locations/Farm_Ranching_spring.webp": "a5d6d20458",
  "assets/locations/Farm_Ranching_summer.webp": "f026e9d0c4",
  "assets/locations/Farm_Ranching_winter.webp": "b60a4c8d20",
  "assets/locations/Farm_fall.webp": "c955113aa5",
  "assets/locations/Farm_spring.webp": "bff339fe4d",
  "assets/locations/Farm_summer.webp": "ed49130405",
  "assets/locations/Farm_winter.webp": "bc6cfe7437",
  "assets/locations/FishShop.webp": "13600010a1",
  "assets/locations/Forest_fall.webp": "3b2f25e151",
  "assets/locations/Forest_spring.webp": "4237a4e8e9",
  "assets/locations/Forest_summer.webp": "bc312c5d66",
  "assets/locations/Forest_winter.webp": "58e2e018aa",
  "assets/locations/Greenhouse.webp": "d7883c35f8",
  "assets/locations/HaleyHouse.webp": "2bb2433f12",
  "assets/locations/HarveyRoom.webp": "fae905604a",
  "assets/locations/Hospital.webp": "ea2a882a27",
  "assets/locations/IslandFarmHouse.webp": "7015345f05",
  "assets/locations/IslandNorthCave1.webp": "0614bcffd8",
  "assets/locations/IslandSouthEastCave.webp": "f0dbb20473",
  "assets/locations/IslandWestCave1.webp": "fe8be2db65",
  "assets/locations/Island_CaptainRoom.webp": "b0ae8d319e",
  "assets/locations/Island_E.webp": "aa5e1be0ff",
  "assets/locations/Island_FarmCave.webp": "45d4ef422d",
  "assets/locations/Island_FieldOffice.webp": "605b91bd77",
  "assets/locations/Island_Hut.webp": "4802557ab7",
  "assets/locations/Island_N.webp": "42fe35eb74",
  "assets/locations/Island_Resort.webp": "b44d889332",
  "assets/locations/Island_S.webp": "6370c0c13d",
  "assets/locations/Island_SE.webp": "f906ba2149",
  "assets/locations/Island_Secret.webp": "f16709d62f",
  "assets/locations/Island_Shrine.webp": "5b55224f6d",
  "assets/locations/Island_W.webp": "8bfcc09f28",
  "assets/locations/JojaMart.webp": "6e15574051",
  "assets/locations/JoshHouse.webp": "cacef80810",
  "assets/locations/LeahHouse.webp": "e32f444b5f",
  "assets/locations/LeoTreeHouse.webp": "6a4ac893b7",
  "assets/locations/LewisBasement.webp": "e4a7afdc57",
  "assets/locations/ManorHouse.webp": "111ada8c05",
  "assets/locations/MarnieBarn.webp": "3a9e67eaf0",
  "assets/locations/MaruBasement.webp": "4af60e0c29",
  "assets/locations/MasteryCave.webp": "65ac7891ac",
  "assets/locations/MermaidHouse.webp": "bd136c7a96",
  "assets/locations/Mine.webp": "5719cfb9ee",
  "assets/locations/Mountain_fall.webp": "c545f2ba65",
  "assets/locations/Mountain_spring.webp": "c2418e9c8a",
  "assets/locations/Mountain_summer.webp": "cc369487fa",
  "assets/locations/Mountain_winter.webp": "1f2d4d3afd",
  "assets/locations/MovieTheater.webp": "b2296bf86d",
  "assets/locations/QiNutRoom.webp": "8e98a6187b",
  "assets/locations/Railroad_fall.webp": "5d7c52e415",
  "assets/locations/Railroad_spring.webp": "1f8f225f97",
  "assets/locations/Railroad_summer.webp": "7945c63f6c",
  "assets/locations/Railroad_winter.webp": "187dd9baa9",
  "assets/locations/RefurbishedSaloonRoom.webp": "2f4254c117",
  "assets/locations/Saloon.webp": "b8077f9151",
  "assets/locations/SamHouse.webp": "b383a54ddc",
  "assets/locations/SandyHouse.webp": "e53ef6e69e",
  "assets/locations/ScienceHouse.webp": "c79b8f98f4",
  "assets/locations/SebastianRoom.webp": "34af8cbb2d",
  "assets/locations/SeedShop.webp": "bb936d92d5",
  "assets/locations/Sewer.webp": "6337fddbcc",
  "assets/locations/Shed.webp": "8f675b9cbe",
  "assets/locations/Shed2.webp": "0b638ab536",
  "assets/locations/SkullCave.webp": "e37cf03313",
  "assets/locations/SlimeHutch.webp": "90cf974f23",
  "assets/locations/Submarine.webp": "bcce8e5fb8",
  "assets/locations/Summit_fall.webp": "d4f3d376b2",
  "assets/locations/Summit_spring.webp": "0d76c908ae",
  "assets/locations/Summit_summer.webp": "dece0a6b08",
  "assets/locations/Summit_winter.webp": "d9881dd045",
  "assets/locations/Sunroom.webp": "c06186acd3",
  "assets/locations/Tent.webp": "d7d1ce4f79",
  "assets/locations/Town_fall.webp": "6988cf85f3",
  "assets/locations/Town_spring.webp": "6cd8a5245c",
  "assets/locations/Town_summer.webp": "dec122130c",
  "assets/locations/Town_winter.webp": "b18b27142c",
  "assets/locations/Trailer.webp": "b98a3ec277",
  "assets/locations/Trailer_big.webp": "bc4af21eea",
  "assets/locations/Tunnel_fall.webp": "3e8e880dce",
  "assets/locations/Tunnel_spring.webp": "ae914d19f4",
  "assets/locations/Tunnel_summer.webp": "8fcddeb078",
  "assets/locations/Tunnel_winter.webp": "c4bec9f6ab",
  "assets/locations/WitchHut.webp": "587159bdfb",
  "assets/locations/WitchSwamp.webp": "a7a7fcc386",
  "assets/locations/WitchWarpCave.webp": "d5c5692a59",
  "assets/locations/WizardHouse.webp": "f616908c48",
  "assets/locations/WizardHouseBasement.webp": "e9d70c3540",
  "assets/locations/Woods_fall.webp": "65929f7db7",
  "assets/locations/Woods_spring.webp": "ae9ec39c1b",
  "assets/locations/Woods_summer.webp": "1622ac3a33",
  "assets/locations/Woods_winter.webp": "1bd46e1276",
  "assets/locations/patches/Beach_fall.webp": "1cda68edfc",
  "assets/locations/patches/Beach_spring.webp": "33451f89bc",
  "assets/locations/patches/Beach_summer.webp": "61cd00fb7d",
  "assets/locations/patches/Beach_winter.webp": "3549310a53",
  "assets/locations/patches/BoatTunnel.webp": "ff9deb8eca",
  "assets/locations/patches/Forest_fall.webp": "8764a37c1d",
  "assets/locations/patches/Forest_spring.webp": "f1f51c440e",
  "assets/locations/patches/Forest_summer.webp": "1b63144427",
  "assets/locations/patches/Forest_winter.webp": "ce3acf6c85",
  "assets/locations/patches/Island_N.webp": "b528d17d1a",
  "assets/locations/patches/Island_S.webp": "ee76158428",
  "assets/locations/patches/Island_W.webp": "252b4fdb59",
  "assets/locations/patches/Mountain_fall.webp": "b75747c6f1",
  "assets/locations/patches/Mountain_spring.webp": "752f9b99e5",
  "assets/locations/patches/Mountain_summer.webp": "8521c7bcce",
  "assets/locations/patches/Mountain_winter.webp": "df8e4fe6d8",
  "assets/locations/patches/Railroad_fall.webp": "a5ff29c41a",
  "assets/locations/patches/Railroad_spring.webp": "615bb37d3a",
  "assets/locations/patches/Railroad_summer.webp": "8da53eeaa3",
  "assets/locations/patches/Railroad_winter.webp": "8b981066c3",
  "assets/locations/patches/Town_fall.webp": "8e5d2f1f4b",
  "assets/locations/patches/Town_spring.webp": "aed4bff4e6",
  "assets/locations/patches/Town_summer.webp": "a5d749fbc8",
  "assets/locations/patches/Town_winter.webp": "07266d4e8d",
  "assets/terrain/bushes.png": "aa32623cd0",
  "assets/terrain/crops.png": "2da288eada",
  "assets/terrain/grass.png": "310e91e57d",
  "assets/terrain/tilled-land.png": "ba44ef74a2",
  "assets/ui/chest-tint-overlay.png": "ec6795a040",
  "assets/ui/chest-tint.png": "756d40265e",
  "assets/ui/coin.png": "331af231fe",
  "assets/ui/digits.png": "3eb0d5b124",
  "assets/ui/junimo.png": "75b0eb838c",
  "assets/ui/menu-fill.png": "c29344c837",
  "assets/ui/menu-frame.png": "3184278375",
  "assets/ui/menu-slot.png": "a60dfecfaf",
  "assets/ui/quality-1.png": "454d1a5991",
  "assets/ui/quality-2.png": "835d8517e7",
  "assets/ui/quality-4.png": "1a1c714850",
  "assets/ui/schematic-floor.png": "8d809200ea",
  "assets/ui/walnut.png": "7aa9697ceb"
};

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
