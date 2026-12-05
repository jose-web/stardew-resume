// Dibujo de un mapa tBIN (ya leído con parseTbin) con las texturas del juego, a 16 px por casilla.
// Lo comparten make-map-images.mjs (los fondos) y make-map-patches.mjs (los cambios de mapa).
import { existsSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { PNG } from 'pngjs';
import { unpackXnb } from './tbin.mjs';

export const TILE = 16;
const LAYER_ORDER = ['Back', 'Buildings', 'Front', 'AlwaysFront'];
const layerRank = id => {
  const i = LAYER_ORDER.findIndex(name => id.startsWith(name));
  return i < 0 ? -1 : i;
};

/** Dibujante para los mapas de `mapsDir` (Content/Maps), con las texturas en caché. */
export function mapRenderer(mapsDir) {
  const textures = new Map();
  async function texture(path) {
    if (!textures.has(path)) {
      const file = path + '.xnb';
      textures.set(path, existsSync(file) ? PNG.sync.read(Buffer.from(await unpackXnb(file))) : null);
    }
    return textures.get(path);
  }

  /**
   * El mapa en la estación `season` (o tal cual, con null). Con `rect` ({ x, y, w, h } en casillas)
   * solo dibuja ese trozo, y con `only` (nombres de capa: Back, Buildings, Front, AlwaysFront) solo esas capas.
   */
  async function render(map, season, rect = null, only = null) {
    const base = map.layers.find(l => l.id === 'Back') ?? map.layers[0];
    const area = rect ?? { x: 0, y: 0, w: base.width, h: base.height };
    const out = new PNG({ width: area.w * TILE, height: area.h * TILE });
    const layers = map.layers.filter(l => l.visible && layerRank(l.id) >= 0 && (!only || only.includes(LAYER_ORDER[layerRank(l.id)]))).sort((a, b) => layerRank(a.id) - layerRank(b.id));
    for (const layer of layers) {
      for (const tile of layer.tiles) {
        if (tile.x < area.x || tile.y < area.y || tile.x >= area.x + area.w || tile.y >= area.y + area.h) continue;
        const sheet = map.sheets.get(tile.sheet);
        if (!sheet) continue;
        let image = sheet.image.replace(/\\/g, '/');
        if (season) image = join(dirname(image), basename(image).replace(/^(spring|summer|fall|winter)_/, season + '_'));
        const tex = await texture(join(mapsDir, image));
        if (!tex) continue;
        const cols = Math.floor((tex.width - sheet.mx) / (sheet.tw + sheet.sx));
        const sx = sheet.mx + (tile.index % cols) * (sheet.tw + sheet.sx);
        const sy = sheet.my + Math.floor(tile.index / cols) * (sheet.th + sheet.sy);
        blend(tex, out, sx, sy, sheet.tw, sheet.th, (tile.x - area.x) * TILE, (tile.y - area.y) * TILE);
      }
    }
    return out;
  }

  return { render };
}

/** ¿Tiene el mapa hojas de estación (spring_*)? Entonces se dibuja una vez por estación. */
export const isSeasonal = map => [...map.sheets.values()].some(s => /(^|[\\/])spring_/.test(s.image));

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
