// Dibuja los fondos de los mapas (public/assets/locations/) a partir de TU instalación de
// Stardew Valley: lee cada mapa (.tbin dentro de Content/Maps/*.xnb), compone sus capas con las
// texturas del juego y guarda una imagen WebP sin pérdida a 16 px por casilla, como el juego. Los
// mapas de exterior salen una vez por estación (<Mapa>_spring.webp...). Uso:
//   node scripts/make-map-images.mjs "C:/Program Files (x86)/Steam/steamapps/common/Stardew Valley"
//   node scripts/make-map-images.mjs <juego> Town Farm_Fishing   (solo esos mapas)
import { mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setReaders } from '@xnb-js/core';
import * as Readers from '@xnb-js/readers';
import sharp from 'sharp';
import { isSeasonal, mapRenderer } from './lib/map-render.mjs';
import { applyOverride, COMPOSITE_MAPS, parseTbin, unpackXnb } from './lib/tbin.mjs';

const [gameDir, ...only] = process.argv.slice(2);
if (!gameDir) {
  console.error('Uso: node scripts/make-map-images.mjs <carpeta de Stardew Valley> [mapas...]');
  process.exit(1);
}
const MAPS = join(gameDir, 'Content', 'Maps');
const OUT = process.env.MAP_OUT ?? fileURLToPath(new URL('../public/assets/locations/', import.meta.url));
mkdirSync(OUT, { recursive: true });
setReaders(Readers);

const SEASONS = ['spring', 'summer', 'fall', 'winter'];

// Variantes temporales (festivales, parches de reformas, minijuegos...) y texturas sueltas: no son
// ubicaciones de la partida.
// (Desert-Festival sí: es la ubicación DesertFestival.)
const SKIP = /[()]|^(Town|Beach|Forest|Mountain)-|_(Add|Remove|Revert)$|Sign|Tiles|[Tt]ilesheet|tiles$|Derby|SquidFest|Obelisk|Greenhouse_Dirt|Bedroom|ChildBed|Crib|Cubby|CornerRoom|DiningRoom|FarUpperRoom|SouthernRoom|FarmHouse_Cellar|marriage|Dreamscape|Balloon|NightScene|SebastianRide|SebastianMountain|SamShow|TargetGame|FishingGame|Stadium|Darkroom|MenuTiles|characterSheet|^cave$|ElliottSea|Festivals|Bridge_|Island_House_|Island_N_Trader|Island_W_Obelisk|Mountain_Shortcuts|Forest_Raccoon|^spouse|MovieTheaterScreen|SkullCaveAltar|Backwoods_|_pirates$/;

const { render } = mapRenderer(MAPS);

// --- Todos los mapas ---
const names = only.length ? only.filter(n => !COMPOSITE_MAPS[n]) : readdirSync(MAPS)
  .filter(f => f.endsWith('.xnb') && !/\.[a-z]{2}-[A-Z]{2}\.xnb$/.test(f))
  .map(f => f.slice(0, -4))
  .filter(name => !SKIP.test(name));

const load = async name => parseTbin(await unpackXnb(join(MAPS, name + '.xnb')));

// Mapas compuestos (la casa con bodega): base + parche, con su propio nombre.
for (const name of Object.keys(COMPOSITE_MAPS)) if (!only.length || only.includes(name)) names.push(name);

let written = 0;
for (const name of names) {
  let map;
  try {
    const composite = COMPOSITE_MAPS[name];
    if (composite) {
      map = applyOverride(await load(composite.base), await load(composite.patch));
    } else {
      const bytes = await unpackXnb(join(MAPS, name + '.xnb'));
      if (new TextDecoder().decode(bytes.subarray(0, 4)) !== 'tBIN') continue; // es una textura
      map = parseTbin(bytes);
    }
  } catch (error) {
    console.warn(`  ${name}: ${error.message}`);
    continue;
  }
  const seasonal = isSeasonal(map);
  for (const season of seasonal ? SEASONS : [null]) {
    const image = await render(map, season);
    // WebP sin pérdida: el pueblo pasa de 8 MB en PNG a ~600 KB.
    await sharp(image.data, { raw: { width: image.width, height: image.height, channels: 4 } })
      .webp({ lossless: true, effort: 6 })
      .toFile(join(OUT, season ? `${name}_${season}.webp` : `${name}.webp`));
    written++;
  }
  console.log(`${name}${seasonal ? ' (4 estaciones)' : ''}`);
}
console.log(`${written} imágenes en public/assets/locations/`);
