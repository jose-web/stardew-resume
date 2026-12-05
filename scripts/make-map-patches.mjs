// Los cambios que el juego hace en los mapas según lo que lleves desbloqueado (el puente de la playa,
// el puente de la cantera, la casa de Pam, el teatro, la casa de la isla...). No vienen en los .tbin:
// los aplica el código de cada ubicación (MakeMapModifications) con parches de mapa (ApplyMapOverride)
// o casilla a casilla (setMapTile, removeTile). Aquí se repiten esas mismas operaciones sobre el mapa
// base, se buscan las casillas que cambian y se dibuja solo ese trozo, ya con el cambio.
//
// Escribe, por mapa (y estación, si el mapa la tiene):
//   public/assets/locations/patches/<mapa>[_estación].webp   los trozos, en una hoja
//   src/lib/map-patches.ts                                    dónde va cada trozo (GENERADO)
// save-game.ts decide con la partida qué cambios están puestos (mapPatchIds()) y FarmMap los pinta
// encima del fondo. Y además building/Greenhouse_Broken.png, el invernadero en ruinas.
// Uso:
//   node scripts/make-map-patches.mjs "C:/Program Files (x86)/Steam/steamapps/common/Stardew Valley"
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setReaders } from '@xnb-js/core';
import * as Readers from '@xnb-js/readers';
import { PNG } from 'pngjs';
import sharp from 'sharp';
import { isSeasonal, mapRenderer, TILE } from './lib/map-render.mjs';
import { actionTarget, parseTbin, tileProp, unpackXnb } from './lib/tbin.mjs';

const gameDir = process.argv[2];
if (!gameDir) {
  console.error('Uso: node scripts/make-map-patches.mjs <carpeta de Stardew Valley>');
  process.exit(1);
}
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const MAPS = join(gameDir, 'Content', 'Maps');
const OUT = join(ROOT, 'public/assets/locations/patches');
mkdirSync(OUT, { recursive: true });
setReaders(Readers);
const SEASONS = ['spring', 'summer', 'fall', 'winter'];

// --- Operaciones (las del código del juego) ---
// Rectángulos en casillas. Las listas de casillas son [x, y] o [x, y, índice].
const range = (x0, x1, y0, y1) => {
  const out = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) out.push([x, y]);
  return out;
};
/** ApplyMapOverride(nombre, origen, destino). */
const override = (name, dest = null, src = null) => ({ op: 'override', name, dest, src });
/** setMapTile en una capa y hoja. */
const set = (layer, sheet, tiles) => ({ op: 'set', layer, sheet, tiles });
/** removeTile en una capa. */
const remove = (layer, tiles) => ({ op: 'remove', layer, tiles });

/**
 * Cada cambio: el mapa, su id (la que usa save-game.ts), las operaciones y, en `after`, los cambios
 * que el juego ya ha hecho antes cuando este se pone (el trozo se dibuja con ellos puestos).
 * Las puertas que trae el parche (sus casillas Action/TouchAction) se sacan solas; las que el juego
 * resuelve en código van en `exits`: `add` [x, y, ancho, alto, destino] y `remove` [x, y, destino].
 * `rects` fija los trozos en vez de buscar lo que cambia, y `frontLayers` las capas de su parte de
 * delante (por defecto Front y AlwaysFront, solo si las hay).
 */
const PATCHES = [
  // Beach.fixBridge: el puente a la zona de las pozas.
  { map: 'Beach', id: 'bridge', ops: [
    set('Buildings', 'untitled tile sheet', range(58, 61, 13, 13).map(([x, y]) => [x, y, 301])),
    set('Back', 'untitled tile sheet', range(58, 61, 14, 14).map(([x, y]) => [x, y, 336])),
  ] },
  // Beach.showCommunityUpgradeShortcuts (atajos de la mejora del pueblo).
  { map: 'Beach', id: 'shortcuts', ops: [
    remove('Buildings', [...range(0, 4, 4, 6), [7, 6], [5, 6], [6, 6], ...range(67, 67, 0, 5), [66, 3], [68, 3]]),
    set('Back', 'untitled tile sheet', [[3, 7, 107]]),
  ] },
  // Mountain.restoreBridge: el puente de la cantera (sala de artesanía del centro cívico).
  { map: 'Mountain', id: 'bridge', ops: [{ op: 'replace', name: 'Mountain-BridgeFixed', x: 92, y: 24, layers: ['Back', 'Buildings', 'Front'] }] },
  // Mountain.ApplyTreehouseIfNecessary: la casa del árbol de Leo.
  { map: 'Mountain', id: 'treehouse', ops: [
    set('Buildings', 'untitled tile sheet2', [[16, 6, 197], [16, 7, 213]]),
    set('Back', 'untitled tile sheet2', [[16, 8, 229]]),
  ] },
  { map: 'Mountain', id: 'shortcuts', ops: [override('Mountain_Shortcuts')] },
  // Forest.fixStump / el árbol caído del mapache (antes de arreglar el tocón).
  { map: 'Forest', id: 'raccoon-house', ops: [remove('AlwaysFront', range(52, 59, 0, 1)), override('Forest_RaccoonHouse', { x: 53, y: 2 })] },
  { map: 'Forest', id: 'raccoon-stump', ops: [remove('AlwaysFront', range(52, 59, 0, 1)), override('Forest_RaccoonStump', { x: 53, y: 2 })] },
  // Forest.removeSewerTrash: la basura de la alcantarilla, cuando el oso se la ha comido.
  { map: 'Forest', id: 'sewer-clean', ops: [
    override('Forest-SewerClean', { x: 83, y: 97 }),
    remove('Buildings', [[43, 106], [17, 106], [13, 105], [4, 85], [2, 85]]),
  ] },
  { map: 'Forest', id: 'shortcuts', ops: [remove('Buildings', [[119, 36]])] },
  // Town.refurbishCommunityCenter: el centro cívico reformado (también el de Joja).
  { map: 'Town', id: 'cc-refurbished', ops: [{ op: 'shift', rect: [47, 58, 11, 20], sheet: 'Town', delta: 12 }] },
  // El tablón de encargos especiales (desde el día 58).
  { map: 'Town', id: 'special-orders', ops: [
    set('Buildings', 'Town', [[61, 93, 2045], [62, 93, 2046], [63, 93, 2047], [60, 93, 2034]]),
    set('Front', 'Town', [[61, 92, 2013], [62, 92, 2014], [63, 92, 2015], [60, 92, 2002]]),
  ] },
  // El oso de la basura: Town-TrashGone y la caseta del perro.
  { map: 'Town', id: 'trash-gone', ops: [
    override('Town-TrashGone', { x: 57, y: 68 }),
    override('Town-DogHouse', { x: 51, y: 65 }),
    remove('Buildings', [[121, 57], [119, 59], [124, 56], [126, 59], [127, 60], [125, 61], [126, 62], [119, 64], [120, 52]]),
  ] },
  // El cine: en el centro cívico (ruta Joja) o en el antiguo JojaMart.
  { map: 'Town', id: 'theater-joja', after: ['cc-refurbished'], ops: [override('Town-TheaterCC', { x: 46, y: 11 }, { x: 46, y: 11, w: 15, h: 17 })] },
  { map: 'Town', id: 'theater', ops: [override('Town-Theater', { x: 84, y: 41 }, { x: 84, y: 41, w: 27, h: 15 })] },
  // Town.showDestroyedJoja (tras el evento 191393) y crackOpenAbandonedJojaMartDoor.
  // La puerta la resuelve Town.checkAction: cerrada tras el evento, y al Joja abandonado cuando se abre.
  { map: 'Town', id: 'joja-destroyed', exits: { remove: [[95, 50, 'JojaMart'], [96, 50, 'JojaMart']] },
    ops: [{ op: 'shift', rect: [90, 101, 42, 51], sheet: 'Town', delta: 20, only: (x, y, layer) => (x > 96 || y < 51) && !(layer === 'Front' && y === 50) }] },
  { map: 'Town', id: 'joja-door', after: ['joja-destroyed'], exits: { add: [[95, 50, 2, 1, 'AbandonedJojaMart']] },
    ops: [set('Buildings', 'Town', [[95, 49, 2000], [96, 49, 2001], [95, 50, 2032], [96, 50, 2033]])] },
  // Town.showImprovedPamHouse.
  { map: 'Town', id: 'pam-house', ops: [{ op: 'pamHouse' }] },
  // Town.showTownCommunityUpgradeShortcuts.
  { map: 'Town', id: 'shortcuts', ops: [
    remove('Buildings', [[90, 2], [90, 1], [90, 0], ...range(98, 98, 0, 4), ...range(92, 94, 104, 105), [93, 106], [94, 106]]),
    remove('Front', [[90, 1], [92, 103], [93, 103], [94, 103]]),
    set('Front', 'Landscape', [[89, 1, 360]]),
    set('Buildings', 'Landscape', [[89, 2, 385], [89, 1, 436], [89, 0, 411], [97, 3, 1683], [97, 2, 1658]]),
    set('Back', 'v16_landscape2', [[98, 4, 12]]),
    set('Back', 'Landscape', [[98, 3, 509], [98, 2, 217], [97, 3, 509], [97, 2, 217]]),
    set('AlwaysFront', 'Landscape', [[98, 2, 1659]]),
  ] },
  // Railroad.MakeMapModifications: la estatua de la bruja y la verja de la cumbre (granja perfecta).
  { map: 'Railroad', id: 'witch-statue-gone', ops: [remove('Buildings', [[54, 35]]), remove('Front', [[54, 34]])] },
  { map: 'Railroad', id: 'summit', ops: [remove('Buildings', range(24, 25, 34, 35))] },
  // Isla norte: el puente a la excavación (el mapa lo trae roto y arreglado según el loro) y la cabaña del mercader.
  { map: 'Island_N', id: 'bridge-broken', ops: [override('Island_Bridge_Broken', { x: 31, y: 52 })] },
  { map: 'Island_N', id: 'bridge-repaired', ops: [override('Island_Bridge_Repaired', { x: 31, y: 52 })] },
  { map: 'Island_N', id: 'trader', ops: [override('Island_N_Trader', { x: 32, y: 64 })] },
  // Isla oeste: la casa restaurada (con su caja de envíos en la posición de siempre, 90, 39), el buzón y el obelisco.
  { map: 'Island_W', id: 'farmhouse', ops: [
    override('Island_House_Restored', { x: 74, y: 33 }),
    override('Island_House_Bin', { x: 90, y: 38 }),
    override('Island_House_Cave', { x: 95, y: 30 }),
  ] },
  { map: 'Island_W', id: 'mailbox', after: ['farmhouse'], ops: [
    set('Buildings', 'untitled tile sheet', [[81, 40, 771]]),
    set('Front', 'untitled tile sheet', [[81, 39, 739]]),
  ] },
  { map: 'Island_W', id: 'obelisk', ops: [override('Island_W_Obelisk', { x: 71, y: 29 })] },
  // Isla sur: el resort.
  { map: 'Island_S', id: 'resort', ops: [
    override('Island_Resort', { x: 9, y: 15 }),
    remove('Buildings', [[41, 28], [42, 28], [42, 29]]),
    remove('Front', [[42, 30]]),
  ] },
  // No es un cambio: la taquilla del túnel del barco (Front en 4,8 y Buildings en 4,9) va encima del
  // barco que pinta BoatTunnel.draw. Se saca tal cual, en `rects`, con esas capas en `frontLayers`.
  { map: 'BoatTunnel', id: 'ticket-machine', ops: [], rects: [{ x: 4, y: 8, w: 1, h: 2 }], frontLayers: ['Buildings', 'Front', 'AlwaysFront'] },
];

// --- El mapa como rejilla por capa (para cambiar casillas sueltas) ---
const key = (x, y) => x + ',' + y;
const mapCache = new Map();
async function loadMap(name) {
  if (!mapCache.has(name)) mapCache.set(name, parseTbin(await unpackXnb(join(MAPS, name + '.xnb'))));
  return mapCache.get(name);
}
function toGrid(map) {
  return {
    sheets: new Map(map.sheets),
    layers: map.layers.map(l => ({ ...l, cells: new Map(l.tiles.map(t => [key(t.x, t.y), t])) })),
  };
}
function fromGrid(grid) {
  return { sheets: grid.sheets, layers: grid.layers.map(({ cells, ...l }) => ({ ...l, tiles: [...cells.values()] })) };
}
function layerOf(grid, id) {
  const layer = grid.layers.find(l => l.id === id);
  if (!layer) throw new Error('No existe la capa ' + id);
  return layer;
}
function put(layer, x, y, tile) {
  if (tile) layer.cells.set(key(x, y), { ...tile, x, y });
  else layer.cells.delete(key(x, y));
}
function requireSheet(grid, id) {
  if (!grid.sheets.has(id)) throw new Error('No existe la hoja ' + id);
  return id;
}

/**
 * ApplyMapOverride: para cada casilla del origen, las capas del parche anteriores a la primera que
 * tiene algo ahí no se tocan; desde esa, cada capa queda como en el parche (vacía si el parche no
 * tiene casilla).
 */
async function applyOverride(grid, { name, dest, src }) {
  const patch = await loadMap(name);
  for (const [id, sheet] of patch.sheets) grid.sheets.set(`${name}:${id}`, sheet);
  const width = Math.max(...patch.layers.map(l => l.width)), height = Math.max(...patch.layers.map(l => l.height));
  const from = src ?? { x: 0, y: 0, w: width, h: height };
  const to = dest ?? { x: 0, y: 0 };
  const base = grid.layers.find(l => l.id === 'Back');
  const layers = patch.layers.map(l => {
    let target = grid.layers.find(t => t.id === l.id);
    if (!target) {
      target = { id: l.id, visible: l.visible, width: base.width, height: base.height, cells: new Map() };
      grid.layers.push(target);
    }
    return { source: l, cells: new Map(l.tiles.map(t => [key(t.x, t.y), t])), target };
  });
  for (let x = 0; x < from.w; x++) {
    for (let y = 0; y < from.h; y++) {
      const sx = from.x + x, sy = from.y + y, dx = to.x + x, dy = to.y + y;
      let found = false;
      for (const { source, cells, target } of layers) {
        if (dx >= target.width || dy >= target.height) continue;
        const tile = cells.get(key(sx, sy));
        if (!found) {
          if (!tile) continue;
          found = true;
        }
        if (sx >= source.width || sy >= source.height) continue;
        put(target, dx, dy, tile ? { ...tile, sheet: `${name}:${tile.sheet}` } : null);
      }
    }
  }
}

async function apply(grid, op) {
  switch (op.op) {
    case 'override':
      return applyOverride(grid, op);
    case 'set': {
      const layer = layerOf(grid, op.layer), sheet = requireSheet(grid, op.sheet);
      for (const [x, y, index] of op.tiles) put(layer, x, y, { sheet, index, props: {} });
      return;
    }
    case 'remove': {
      const layer = layerOf(grid, op.layer);
      for (const [x, y] of op.tiles) put(layer, x, y, null);
      return;
    }
    case 'replace': {
      // Mountain.restoreBridge: copia el parche entero en esas capas (vacío incluido) con la primera hoja del mapa.
      const patch = await loadMap(op.name);
      const sheet = [...grid.sheets.keys()][0];
      const back = patch.layers.find(l => l.id === 'Back');
      for (const id of op.layers) {
        const cells = new Map(patch.layers.find(l => l.id === id).tiles.map(t => [key(t.x, t.y), t]));
        const target = layerOf(grid, id);
        for (let x = 0; x < back.width; x++) {
          for (let y = 0; y < back.height; y++) {
            const tile = cells.get(key(x, y));
            put(target, op.x + x, op.y + y, tile ? { sheet, index: tile.index, props: {} } : null);
          }
        }
      }
      return;
    }
    case 'shift': {
      // Town.refurbishCommunityCenter / showDestroyedJoja: las casillas de la hoja «Town» con índice
      // mayor que 1200 pasan a la versión de al lado (+delta). El rectángulo incluye su borde derecho e inferior.
      const [x0, x1, y0, y1] = op.rect;
      for (const id of ['Back', 'Buildings', 'Front', 'AlwaysFront']) {
        const layer = layerOf(grid, id);
        for (const [x, y] of range(x0, x1, y0, y1)) {
          const tile = layer.cells.get(key(x, y));
          if (!tile || tile.sheet !== op.sheet || tile.index <= 1200) continue;
          if (op.only && !op.only(x, y, id)) continue;
          put(layer, x, y, { ...tile, index: tile.index + op.delta });
        }
      }
      return;
    }
    case 'pamHouse': {
      // Town.showImprovedPamHouse: la caravana de 69-76 × 66-68 pasa a la casa (+842), la fila de la
      // puerta se corrige (1568 → 1562) y el tejado (69-76 × 60-65) se pone en AlwaysFront donde no hay nada.
      const buildings = layerOf(grid, 'Buildings'), front = layerOf(grid, 'Front'), always = layerOf(grid, 'AlwaysFront');
      for (const [x, y] of range(69, 76, 66, 68)) {
        const b = buildings.cells.get(key(x, y));
        if (b) {
          put(buildings, x, y, { ...b, index: b.index + 842 });
          if (b.sheet === 'Town' && b.index + 842 === 1568) put(buildings, x, y, { ...b, index: 1562 });
        }
        const f = front.cells.get(key(x, y));
        if (f && y < 68) put(front, x, y, { ...f, index: f.index + 842 });
      }
      const town = requireSheet(grid, 'Town');
      for (const [x, y] of range(69, 76, 60, 65)) {
        if (!always.cells.has(key(x, y))) put(always, x, y, { sheet: town, index: 1336 + (x - 69) + (y - 60) * 32, props: {} });
      }
      put(buildings, 63, 68, null);
      put(buildings, 62, 72, null);
      put(buildings, 74, 71, null);
      return;
    }
    default:
      throw new Error('Operación desconocida: ' + op.op);
  }
}

/** Casillas que cambian (en cualquier capa) entre dos rejillas. */
function changedTiles(a, b) {
  const look = (grid, layerId, k) => {
    const tile = grid.layers.find(l => l.id === layerId)?.cells.get(k);
    if (!tile) return '';
    return grid.sheets.get(tile.sheet)?.image + '#' + tile.index;
  };
  const ids = new Set([...a.layers, ...b.layers].map(l => l.id));
  const keys = new Set([...a.layers, ...b.layers].flatMap(l => [...l.cells.keys()]));
  const out = [];
  for (const k of keys) {
    if ([...ids].some(id => look(a, id, k) !== look(b, id, k))) out.push(k.split(',').map(Number));
  }
  return out;
}

/** Agrupa las casillas en rectángulos (se juntan los que quedan a una casilla o menos). */
function clusters(tiles) {
  let rects = tiles.map(([x, y]) => ({ x0: x, y0: y, x1: x, y1: y }));
  for (let merged = true; merged;) {
    merged = false;
    for (let i = 0; i < rects.length && !merged; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i], b = rects[j];
        if (a.x0 - 2 < b.x1 && b.x0 - 2 < a.x1 && a.y0 - 2 < b.y1 && b.y0 - 2 < a.y1) {
          rects[i] = { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) };
          rects.splice(j, 1);
          merged = true;
          break;
        }
      }
    }
  }
  return rects.map(r => ({ x: r.x0, y: r.y0, w: r.x1 - r.x0 + 1, h: r.y1 - r.y0 + 1 })).sort((a, b) => a.y - b.y || a.x - b.x);
}

/**
 * Puertas de una rejilla, como en make-map-warps.mjs: «x,y,destino» de cada casilla con Action
 * (Buildings) o TouchAction (Back) de salida; las de pisar se amplían dos casillas hacia arriba.
 */
function doors(grid) {
  const map = { sheets: grid.sheets };
  const out = new Set();
  for (const layer of grid.layers) {
    const prop = layer.id === 'Buildings' ? 'Action' : layer.id === 'Back' ? 'TouchAction' : null;
    if (!prop) continue;
    for (const tile of layer.cells.values()) {
      const to = actionTarget(tileProp(map, tile, prop));
      if (!to) continue;
      for (const dy of prop === 'TouchAction' ? [0, 1, 2] : [0]) if (tile.y - dy >= 0) out.add(`${tile.x},${tile.y - dy},${to}`);
    }
  }
  return out;
}
const FRONT = ['Front', 'AlwaysFront'];
const hasFront = (grid, rect) => grid.layers.some(l => FRONT.some(id => l.id.startsWith(id)) && [...l.cells.values()]
  .some(t => t.x >= rect.x && t.y >= rect.y && t.x < rect.x + rect.w && t.y < rect.y + rect.h));

// --- Cada mapa: sus trozos en una hoja por estación ---
const { render } = mapRenderer(MAPS);
const PAD = 1;
const table = {};
for (const mapName of [...new Set(PATCHES.map(p => p.map))]) {
  const base = await loadMap(mapName);
  const pieces = [];
  const exits = {};
  for (const patch of PATCHES.filter(p => p.map === mapName)) {
    const before = toGrid(base);
    for (const id of patch.after ?? []) for (const op of PATCHES.find(p => p.map === mapName && p.id === id).ops) await apply(before, op);
    const after = toGrid(fromGrid(before));
    for (const op of patch.ops) await apply(after, op);
    const rects = patch.rects ?? clusters(changedTiles(before, after));
    if (!rects.length) console.warn(`  ${mapName}/${patch.id}: no cambia nada`);
    const map = fromGrid(after);
    for (const rect of rects) {
      const piece = { id: patch.id, rect, map };
      pieces.push(piece);
      // Front y AlwaysFront se dibujan en el juego encima de todo (arbustos, árboles, el granjero):
      // aparte, para pintarlos sobre las cosas del mapa.
      if (patch.frontLayers || hasFront(after, rect)) pieces.push({ id: patch.id, rect, map, front: piece, layers: patch.frontLayers ?? FRONT });
    }

    // Las puertas que el parche pone o quita.
    const [was, now] = [doors(before), doors(after)];
    const point = s => { const [x, y, to] = s.split(','); return [Number(x), Number(y), to]; };
    // Casillas seguidas de una fila con el mismo destino, en un solo rectángulo.
    const add = [];
    for (const [x, y, to] of [...now].filter(d => !was.has(d)).map(point).sort((a, b) => a[1] - b[1] || a[0] - b[0])) {
      const run = add.find(r => r[4] === to && r[1] === y && r[0] + r[2] === x);
      if (run) run[2]++;
      else add.push([x, y, 1, 1, to]);
    }
    add.push(...(patch.exits?.add ?? []));
    const remove = [...was].filter(d => !now.has(d)).map(point).concat(patch.exits?.remove ?? []);
    if (add.length || remove.length) exits[patch.id] = { add, remove };
  }

  // Estantes, de más alto a más bajo; la misma colocación para todas las estaciones.
  const order = [...pieces].sort((a, b) => b.rect.h - a.rect.h || b.rect.w - a.rect.w);
  const sheetW = Math.max(256, ...order.map(p => p.rect.w * TILE + PAD * 2));
  let x = 0, y = 0, rowH = 0;
  for (const piece of order) {
    const w = piece.rect.w * TILE + PAD * 2, h = piece.rect.h * TILE + PAD * 2;
    if (x + w > sheetW) { x = 0; y += rowH; rowH = 0; }
    piece.sx = x + PAD;
    piece.sy = y + PAD;
    x += w;
    rowH = Math.max(rowH, h);
  }
  const sheetH = y + rowH;

  const seasonal = isSeasonal(base);
  for (const season of seasonal ? SEASONS : [null]) {
    const sheet = new PNG({ width: sheetW, height: sheetH });
    for (const piece of pieces) {
      const image = await render(piece.map, season, piece.rect, piece.front ? piece.layers : null);
      PNG.bitblt(image, sheet, 0, 0, image.width, image.height, piece.sx, piece.sy);
    }
    await sharp(sheet.data, { raw: { width: sheetW, height: sheetH, channels: 4 } })
      .webp({ lossless: true, effort: 6 })
      .toFile(join(OUT, season ? `${mapName}_${season}.webp` : `${mapName}.webp`));
  }

  const patches = {};
  for (const piece of pieces) {
    if (piece.front) continue;
    const entry = [piece.rect.x, piece.rect.y, piece.rect.w, piece.rect.h, piece.sx, piece.sy];
    const front = pieces.find(p => p.front === piece);
    if (front) entry.push(front.sx, front.sy);
    (patches[piece.id] ??= []).push(entry);
  }
  table[mapName] = { seasonal, w: sheetW, h: sheetH, patches, exits };
  console.log(`${mapName}: ${pieces.length} trozos (${Object.keys(patches).join(', ')})${seasonal ? ', 4 estaciones' : ''}`);
  for (const [id, { add, remove }] of Object.entries(exits)) console.log(`  ${id}: salidas +${add.map(a => a[4]).join(' +')} ${remove.map(r => '-' + r[2]).join(' ')}`);
}

const lines = Object.entries(table).map(([map, { seasonal, w, h, patches, exits }]) => `  ${JSON.stringify(map)}: {
    seasonal: ${seasonal}, w: ${w}, h: ${h},
    patches: {
${Object.entries(patches).map(([id, list]) => `      ${JSON.stringify(id)}: [${list.map(p => `[${p.join(', ')}]`).join(', ')}],`).join('\n')}
    },
    exits: {
${Object.entries(exits).map(([id, e]) => `      ${JSON.stringify(id)}: ${JSON.stringify(e)},`).join('\n')}
    },
  },`);
writeFileSync(join(ROOT, 'src/lib/map-patches.ts'), `/**
 * Cambios de los mapas según lo desbloqueado: por mapa, los trozos de cada cambio, ya dibujados en
 * public/assets/locations/patches/<mapa>[_estación].webp. Cada trozo es
 * [x, y, ancho, alto] en casillas, donde va en el mapa, y [x, y] en píxeles de la hoja; si el trozo
 * tiene capas Front/AlwaysFront (que el juego pinta encima de todo), dos más: [x, y] de esas capas solas.
 * \`exits\`: las salidas que cada cambio añade ([x, y, ancho, alto, destino]) o quita ([x, y, destino]).
 * GENERADO por scripts/make-map-patches.mjs: no lo edites a mano.
 */
type Piece = readonly [number, number, number, number, number, number] | readonly [number, number, number, number, number, number, number, number];

export interface MapPatchSheet {
  seasonal: boolean;
  w: number;
  h: number;
  patches: Readonly<Record<string, readonly Piece[]>>;
  exits: Readonly<Record<string, { add: readonly (readonly [number, number, number, number, string])[]; remove: readonly (readonly [number, number, string])[] }>>;
}

export const MAP_PATCHES: Readonly<Record<string, MapPatchSheet>> = {
${lines.join('\n')}
};
`);

// El invernadero en ruinas: la mitad de arriba de Buildings/Greenhouse (Building.getSourceRect sube
// el recorte una altura mientras la granja no tiene greenhouseUnlocked).
const greenhouse = PNG.sync.read(Buffer.from(await unpackXnb(join(gameDir, 'Content', 'Buildings', 'Greenhouse.xnb'))));
const broken = new PNG({ width: 112, height: 160 });
PNG.bitblt(greenhouse, broken, 0, 0, 112, 160, 0, 0);
writeFileSync(join(ROOT, 'public/assets/building/Greenhouse_Broken.png'), PNG.sync.write(broken));
console.log('building/Greenhouse_Broken.png');
