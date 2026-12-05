// Lector del formato tBIN de xTile (los mapas del juego, dentro de Content/Maps/*.xnb).
// Devuelve las propiedades del mapa, las hojas de casillas (con las propiedades por casilla de la
// hoja, «@TileIndex@<n>@Clave») y las capas con sus casillas y las propiedades de cada una.
import { readFileSync } from 'node:fs';
import { bufferToContents } from '@xnb-js/core';

/** Bytes del contenido de un .xnb (para un mapa, empiezan por «tBIN»). */
export async function unpackXnb(file) {
  const buffer = readFileSync(file);
  const { content } = bufferToContents(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
  return new Uint8Array(await content.arrayBuffer());
}

export const isTbin = bytes => new TextDecoder().decode(bytes.subarray(0, 4)) === 'tBIN';

export function parseTbin(bytes) {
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
  str(); str();
  const mapProps = props();

  const sheets = new Map();
  for (let n = i32(); n > 0; n--) {
    const id = str(); str();
    const image = str();
    const sheet = { image, w: i32(), h: i32(), tw: i32(), th: i32(), mx: i32(), my: i32(), sx: i32(), sy: i32() };
    sheet.props = props();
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
          const index = i32(); u8();
          tiles.push({ x, y, sheet, index, props: props() });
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
          const tileProps = props();
          if (first) tiles.push({ x, y, ...first, props: tileProps });
          x++;
        } else throw new Error(`Marca desconocida "${c}" en la capa ${id}`);
      }
    }
    layers.push({ id, visible, width, height, tw, th, tiles });
  }
  return { props: mapProps, sheets, layers };
}

/** Acciones de puerta que no dicen el destino: van siempre al mismo sitio. */
const FIXED = {
  WarpCommunityCenter: 'CommunityCenter', WarpGreenhouse: 'Greenhouse', EnterSewer: 'Sewer',
  WarpWomensLocker: 'BathHouse_WomensLocker', WarpMensLocker: 'BathHouse_MensLocker',
  Theater_Entrance: 'MovieTheater', WizardHatch: 'WizardHouseBasement', Mine: 'Mine',
  // Las taquillas desde la piscina, la tienda de Willy al muelle del barco, la sala de maestría del
  // bosque, el invernadero de Caroline y el obelisco de la granja de la isla.
  WomensLocker: 'BathHouse_WomensLocker', MensLocker: 'BathHouse_MensLocker', WarpBoatTunnel: 'BoatTunnel',
  MasteryRoom: 'MasteryCave', Warp_Sunroom_Door: 'Sunroom', FarmObelisk: 'Farm',
};

/** Destino de una acción de casilla, o null si no es una salida. */
export function actionTarget(value) {
  const [kind, ...args] = String(value ?? '').trim().split(/\s+/);
  if (FIXED[kind]) return FIXED[kind];
  if (kind === 'Warp' || kind === 'LockedDoorWarp') {
    // Action Warp x y Destino; TouchAction Warp Destino x y.
    return /^-?\d+$/.test(args[0] ?? '') ? args[2] : args[0];
  }
  if (kind === 'MagicWarp') return args[0];
  return null;
}

/** Propiedad de una casilla: la suya o, si no, la que su hoja define para ese índice. */
export function tileProp(map, tile, key) {
  return tile.props?.[key] ?? map.sheets.get(tile.sheet)?.props?.[`@TileIndex@${tile.index}@${key}`];
}

/**
 * Mapas que el juego monta poniendo un parche encima de otro (ApplyMapOverride). La casa con
 * bodega (nivel 3) es FarmHouse2 con FarmHouse_Cellar, que solo trae la escalera (18-21 × 32-35)
 * con su TouchAction «Warp Cellar».
 */
export const COMPOSITE_MAPS = {
  FarmHouse3: { base: 'FarmHouse2', patch: 'FarmHouse_Cellar' },
};

/**
 * Aplica `patch` sobre `base` en las mismas coordenadas: en cada capa del parche se quitan las
 * casillas de la base dentro del rectángulo que ocupa esa capa del parche y se ponen las suyas (si se
 * borrara el rectángulo de todo el parche en todas las capas, quedarían huecos en el suelo). Las hojas
 * del parche se renombran para no chocar con las de la base. Las propiedades son las de la base.
 */
export function applyOverride(base, patch) {
  const sheets = new Map(base.sheets);
  for (const [id, sheet] of patch.sheets) sheets.set('patch:' + id, sheet);
  const layers = base.layers.map(layer => {
    const extra = patch.layers.find(l => l.id === layer.id);
    if (!extra || extra.tiles.length === 0) return layer;
    const xs = extra.tiles.map(t => t.x), ys = extra.tiles.map(t => t.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const inside = t => t.x >= x0 && t.x <= x1 && t.y >= y0 && t.y <= y1;
    return {
      ...layer,
      tiles: [...layer.tiles.filter(t => !inside(t)), ...extra.tiles.map(t => ({ ...t, sheet: 'patch:' + t.sheet }))],
    };
  });
  return { props: base.props, sheets, layers };
}
