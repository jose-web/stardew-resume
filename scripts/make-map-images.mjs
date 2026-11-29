// Dibuja los fondos de los mapas (public/assets/locations/) a partir de TU instalación de
// Stardew Valley: lee cada mapa (.tbin dentro de Content/Maps/*.xnb), compone sus capas con las
// texturas del juego y guarda una imagen WebP sin pérdida a 16 px por casilla, como el juego. Los
// mapas de exterior salen una vez por estación (<Mapa>_spring.webp...). Uso:
//   node scripts/make-map-images.mjs "C:/Program Files (x86)/Steam/steamapps/common/Stardew Valley"
//   node scripts/make-map-images.mjs <juego> Town Farm_Fishing   (solo esos mapas)
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bufferToContents, setReaders } from '@xnb-js/core';
import * as Readers from '@xnb-js/readers';
import { PNG } from 'pngjs';
import sharp from 'sharp';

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
async function unpack(file) {
  const buffer = readFileSync(file);
  const { content } = bufferToContents(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
  return new Uint8Array(await content.arrayBuffer());
}

const textures = new Map();
async function texture(path) {
  if (!textures.has(path)) {
    const file = path + '.xnb';
    textures.set(path, existsSync(file) ? PNG.sync.read(Buffer.from(await unpack(file))) : null);
  }
  return textures.get(path);
}

// --- Formato tBIN (xTile) ---
function parseTbin(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 0;
  const u8 = () => view.getUint8(pos++);
  const i32 = () => { const v = view.getInt32(pos, true); pos += 4; return v; };
  const f32 = () => { const v = view.getFloat32(pos, true); pos += 4; return v; };
  const str = () => { const n = i32(); const s = new TextDecoder().decode(bytes.subarray(pos, pos + n)); pos += n; return s; };
  const props = () => {
    const out = {};
    for (let n = i32(); n > 0; n--) {
      const key = str();
      const type = u8();
      out[key] = type === 0 ? u8() !== 0 : type === 1 ? i32() : type === 2 ? f32() : str();
    }
    return out;
  };

  const magic = new TextDecoder().decode(bytes.subarray(0, 6));
  if (magic !== 'tBIN10') throw new Error('No es un mapa tBIN10: ' + magic);
  pos = 6;
  str(); str(); props();

  const sheets = new Map();
  for (let n = i32(); n > 0; n--) {
    const id = str(); str();
    const image = str();
    const sheet = { image, w: i32(), h: i32(), tw: i32(), th: i32(), mx: i32(), my: i32(), sx: i32(), sy: i32() };
    props();
    sheets.set(id, sheet);
  }

  const layers = [];
  for (let n = i32(); n > 0; n--) {
    const id = str();
    const visible = u8() !== 0;
    str();
    const width = i32(), height = i32(), tw = i32(), th = i32();
    props();
    const tiles = [];
    let sheet = null;
    for (let y = 0; y < height; y++) {
      let x = 0;
      while (x < width) {
        const c = String.fromCharCode(u8());
        if (c === 'T') sheet = str();
        else if (c === 'N') x += i32();
        else if (c === 'S') {
          const index = i32(); u8(); props();
          tiles.push({ x, y, sheet, index });
          x++;
        } else if (c === 'A') {
          i32();
          const frames = i32();
          let first = null;
          for (let f = 0; f < frames;) {
            const k = String.fromCharCode(u8());
            if (k === 'T') sheet = str();
            else if (k === 'S') { const index = i32(); u8(); props(); first ??= { sheet, index }; f++; }
            else throw new Error('Marca de animación desconocida: ' + k);
          }
          props();
          if (first) tiles.push({ x, y, ...first });
          x++;
        } else throw new Error(`Marca desconocida "${c}" en la capa ${id}`);
      }
    }
    layers.push({ id, visible, width, height, tw, th, tiles });
  }
  return { sheets, layers };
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
const names = only.length ? only : readdirSync(MAPS)
  .filter(f => f.endsWith('.xnb') && !/\.[a-z]{2}-[A-Z]{2}\.xnb$/.test(f))
  .map(f => f.slice(0, -4))
  .filter(name => !SKIP.test(name));

let written = 0;
for (const name of names) {
  let map;
  try {
    const bytes = await unpack(join(MAPS, name + '.xnb'));
    if (new TextDecoder().decode(bytes.subarray(0, 4)) !== 'tBIN') continue; // es una textura
    map = parseTbin(bytes);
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
