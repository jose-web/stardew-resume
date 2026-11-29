// Dibuja los fondos de los mapas (public/assets/locations/) a partir de TU instalación de
// Stardew Valley: lee cada mapa (.tbin dentro de Content/Maps/*.xnb), compone sus capas con las
// texturas del juego y guarda una imagen WebP sin pérdida a 16 px por casilla, como el juego. Los
// mapas de exterior salen una vez por estación (<Mapa>_spring.webp...). Uso:
//   node scripts/make-map-images.mjs "C:/Program Files (x86)/Steam/steamapps/common/Stardew Valley"
//   node scripts/make-map-images.mjs <juego> Town Farm_Fishing   (solo esos mapas)
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setReaders } from '@xnb-js/core';
import * as Readers from '@xnb-js/readers';
import { PNG } from 'pngjs';
import sharp from 'sharp';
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
const TILE = 16;

// Variantes temporales (festivales, parches de reformas, minijuegos...) y texturas sueltas: no son
// ubicaciones de la partida.
// (Desert-Festival sí: es la ubicación DesertFestival.)
const SKIP = /[()]|^(Town|Beach|Forest|Mountain)-|_(Add|Remove|Revert)$|Sign|Tiles|[Tt]ilesheet|tiles$|Derby|SquidFest|Obelisk|Greenhouse_Dirt|Bedroom|ChildBed|Crib|Cubby|CornerRoom|DiningRoom|FarUpperRoom|SouthernRoom|FarmHouse_Cellar|marriage|Dreamscape|Balloon|NightScene|SebastianRide|SebastianMountain|SamShow|TargetGame|FishingGame|Stadium|Darkroom|MenuTiles|characterSheet|^cave$|ElliottSea|Festivals|Bridge_|Island_House_|Island_N_Trader|Island_W_Obelisk|Mountain_Shortcuts|Forest_Raccoon|^spouse|MovieTheaterScreen|SkullCaveAltar|Backwoods_|_pirates$/;

// --- XNB → bytes ---
const unpack = unpackXnb;

const textures = new Map();
async function texture(path) {
  if (!textures.has(path)) {
    const file = path + '.xnb';
    textures.set(path, existsSync(file) ? PNG.sync.read(Buffer.from(await unpack(file))) : null);
  }
  return textures.get(path);
}

// --- Dibujo ---
const LAYER_ORDER = ['Back', 'Buildings', 'Front', 'AlwaysFront'];
const layerRank = id => {
  const i = LAYER_ORDER.findIndex(name => id.startsWith(name));
  return i < 0 ? -1 : i;
};

async function render(map, season) {
  const base = map.layers.find(l => l.id === 'Back') ?? map.layers[0];
  const width = base.width * TILE, height = base.height * TILE;
  const out = new PNG({ width, height });
  const layers = map.layers.filter(l => l.visible && layerRank(l.id) >= 0).sort((a, b) => layerRank(a.id) - layerRank(b.id));
  for (const layer of layers) {
    for (const tile of layer.tiles) {
      const sheet = map.sheets.get(tile.sheet);
      if (!sheet) continue;
      let image = sheet.image.replace(/\\/g, '/');
      if (season) image = join(dirname(image), basename(image).replace(/^(spring|summer|fall|winter)_/, season + '_'));
      const tex = await texture(join(MAPS, image));
      if (!tex) continue;
      const cols = Math.floor((tex.width - sheet.mx) / (sheet.tw + sheet.sx));
      const sx = sheet.mx + (tile.index % cols) * (sheet.tw + sheet.sx);
      const sy = sheet.my + Math.floor(tile.index / cols) * (sheet.th + sheet.sy);
      blend(tex, out, sx, sy, sheet.tw, sheet.th, tile.x * TILE, tile.y * TILE);
    }
  }
  return out;
}

/** Copia una casilla con mezcla alfa. */
function blend(src, dst, sx, sy, w, h, dx, dy) {
  for (let y = 0; y < h; y++) {
    if (sy + y >= src.height || dy + y >= dst.height) break;
    for (let x = 0; x < w; x++) {
      if (sx + x >= src.width || dx + x >= dst.width) break;
      const s = ((sy + y) * src.width + sx + x) * 4;
      const a = src.data[s + 3];
      if (a === 0) continue;
      const d = ((dy + y) * dst.width + dx + x) * 4;
      if (a === 255) {
        dst.data[d] = src.data[s]; dst.data[d + 1] = src.data[s + 1]; dst.data[d + 2] = src.data[s + 2]; dst.data[d + 3] = 255;
      } else {
        const k = a / 255, da = dst.data[d + 3] / 255, oa = k + da * (1 - k);
        for (let c = 0; c < 3; c++) dst.data[d + c] = Math.round((src.data[s + c] * k + dst.data[d + c] * da * (1 - k)) / (oa || 1));
        dst.data[d + 3] = Math.round(oa * 255);
      }
    }
  }
}

// --- Todos los mapas ---
const names = only.length ? only.filter(n => !COMPOSITE_MAPS[n]) : readdirSync(MAPS)
  .filter(f => f.endsWith('.xnb') && !/\.[a-z]{2}-[A-Z]{2}\.xnb$/.test(f))
  .map(f => f.slice(0, -4))
  .filter(name => !SKIP.test(name));

const load = async name => parseTbin(await unpack(join(MAPS, name + '.xnb')));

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
      const bytes = await unpack(join(MAPS, name + '.xnb'));
      if (new TextDecoder().decode(bytes.subarray(0, 4)) !== 'tBIN') continue; // es una textura
      map = parseTbin(bytes);
    }
  } catch (error) {
    console.warn(`  ${name}: ${error.message}`);
    continue;
  }
  const seasonal = [...map.sheets.values()].some(s => /(^|[\\/])spring_/.test(s.image));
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
