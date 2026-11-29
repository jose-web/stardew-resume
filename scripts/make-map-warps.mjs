// Salidas de cada mapa (src/lib/map-warps.ts) a partir de TU instalación de Stardew Valley, para
// poder pulsar en una puerta o en el borde del mapa e ir a la otra ubicación. Se sacan de:
//   - la propiedad «Warp» del mapa: «x y Destino dx dy» repetido (los bordes; x o y caen justo
//     fuera del mapa y aquí se pegan al borde);
//   - las casillas con «Action» (capa Buildings: puertas) o «TouchAction» (capa Back) de tipo
//     Warp, LockedDoorWarp, MagicWarp y las puertas especiales (Centro comunitario, alcantarilla...);
//   - las que el juego resuelve en su código (EXTRA_WARPS: el tubo del bosque, la escalera de la alcantarilla);
//   - y algunas cambiadas de sitio para que se entiendan mejor (MOVED_WARPS).
// Las casillas contiguas con el mismo destino se juntan en un rectángulo. Solo se leen los mapas
// que tienen fondo en public/assets/locations/. Uso:
//   node scripts/make-map-warps.mjs "C:/Program Files (x86)/Steam/steamapps/common/Stardew Valley"
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setReaders } from '@xnb-js/core';
import * as Readers from '@xnb-js/readers';
import { applyOverride, COMPOSITE_MAPS, isTbin, parseTbin, tileProp, unpackXnb } from './lib/tbin.mjs';

const gameDir = process.argv[2];
if (!gameDir) {
  console.error('Uso: node scripts/make-map-warps.mjs <carpeta de Stardew Valley>');
  process.exit(1);
}
const MAPS = join(gameDir, 'Content', 'Maps');
const LOCATIONS = fileURLToPath(new URL('../public/assets/locations/', import.meta.url));
const TARGET = fileURLToPath(new URL('../src/lib/map-warps.ts', import.meta.url));
setReaders(Readers);

/** Acciones de puerta que no dicen el destino: van siempre al mismo sitio. */
const FIXED = {
  WarpCommunityCenter: 'CommunityCenter', WarpGreenhouse: 'Greenhouse', EnterSewer: 'Sewer',
  WarpWomensLocker: 'BathHouse_WomensLocker', WarpMensLocker: 'BathHouse_MensLocker',
  Theater_Entrance: 'MovieTheater', WizardHatch: 'WizardHouseBasement', Mine: 'Mine',
};

/**
 * Salidas que el juego resuelve en su código y no en el mapa: [x, y, ancho, alto, destino].
 * La rejilla del tubo del bosque (Forest.checkAction, con la llave oxidada) y la escalera de la
 * alcantarilla que sube al pueblo (Sewer.checkAction).
 */
const EXTRA_WARPS = {
  Forest: [[93, 97, 3, 3, 'Sewer']],
  Sewer: [[16, 8, 1, 3, 'Town']],
};

/**
 * Salidas que se cambian de sitio para que sean más intuitivas: sustituyen a las que el mapa trae
 * hacia ese destino. En la parada del autobús, el aviso «Warp» del mapa al Trasbosque está entre
 * los árboles (columna 11); aquí se pone al principio de la carretera, en el borde izquierdo.
 */
const MOVED_WARPS = {
  BusStop: { Backwoods: [[0, 6, 2, 4]] },
};

/** Destino de una acción de casilla, o null si no es una salida. */
function actionTarget(value) {
  const [kind, ...args] = String(value ?? '').trim().split(/\s+/);
  if (FIXED[kind]) return FIXED[kind];
  if (kind === 'Warp' || kind === 'LockedDoorWarp') {
    // Action Warp x y Destino; TouchAction Warp Destino x y.
    return /^-?\d+$/.test(args[0] ?? '') ? args[2] : args[0];
  }
  if (kind === 'MagicWarp') return args[0];
  return null;
}

/** Junta puntos con el mismo destino: primero tramos por fila, luego tramos iguales en filas seguidas. */
function merge(points) {
  const out = [];
  const byTarget = new Map();
  for (const p of points) {
    if (!byTarget.has(p.to)) byTarget.set(p.to, new Set());
    byTarget.get(p.to).add(`${p.x},${p.y}`);
  }
  for (const [to, set] of byTarget) {
    const cells = [...set].map(s => s.split(',').map(Number)).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const runs = [];
    for (const [x, y] of cells) {
      const last = runs[runs.length - 1];
      if (last && last.y === y && last.x + last.w === x) last.w++;
      else runs.push({ x, y, w: 1, h: 1 });
    }
    const rects = [];
    for (const run of runs) {
      const above = rects.find(r => r.x === run.x && r.w === run.w && r.y + r.h === run.y);
      if (above) above.h++;
      else rects.push({ ...run });
    }
    for (const r of rects) out.push([r.x, r.y, r.w, r.h, to]);
  }
  return out;
}

const names = [...new Set(readdirSync(LOCATIONS)
  .filter(f => f.endsWith('.webp'))
  .map(f => f.slice(0, -5).replace(/_(spring|summer|fall|winter)$/, '')))].sort();

const warps = {};
for (const name of names) {
  let map;
  try {
    const load = async n => parseTbin(await unpackXnb(join(MAPS, n + '.xnb')));
    const composite = COMPOSITE_MAPS[name];
    if (composite) {
      map = applyOverride(await load(composite.base), await load(composite.patch));
    } else {
      const bytes = await unpackXnb(join(MAPS, name + '.xnb'));
      if (!isTbin(bytes)) continue;
      map = parseTbin(bytes);
    }
  } catch (error) {
    console.warn(`  ${name}: ${error.message}`);
    continue;
  }
  const base = map.layers.find(l => l.id === 'Back') ?? map.layers[0];
  const clampX = x => Math.min(base.width - 1, Math.max(0, x));
  const clampY = y => Math.min(base.height - 1, Math.max(0, y));
  const points = [];

  const parts = String(map.props.Warp ?? '').trim().split(/\s+/).filter(Boolean);
  for (let i = 0; i + 4 < parts.length; i += 5) {
    const [x, y] = [Number(parts[i]), Number(parts[i + 1])];
    if (Number.isFinite(x) && Number.isFinite(y)) points.push({ x: clampX(x), y: clampY(y), to: parts[i + 2] });
  }
  for (const layer of map.layers) {
    const key = layer.id === 'Buildings' ? 'Action' : layer.id === 'Back' ? 'TouchAction' : null;
    if (!key) continue;
    for (const tile of layer.tiles) {
      const to = actionTarget(tileProp(map, tile, key));
      if (!to) continue;
      points.push({ x: tile.x, y: tile.y, to });
      // Las de pisar (escaleras, trampillas) están en el último peldaño, casi negro: se amplían dos
      // casillas hacia arriba para cubrir la escalera dibujada.
      if (key === 'TouchAction') for (const dy of [1, 2]) if (tile.y - dy >= 0) points.push({ x: tile.x, y: tile.y - dy, to });
    }
  }
  const moved = MOVED_WARPS[name] ?? {};
  const rects = [
    ...merge(points.filter(p => p.to && p.to !== name && !moved[p.to])),
    ...Object.entries(moved).flatMap(([to, list]) => list.map(r => [...r, to])),
    ...(EXTRA_WARPS[name] ?? []),
  ];
  if (rects.length) warps[name] = rects;
}

const total = Object.values(warps).reduce((n, list) => n + list.length, 0);
writeFileSync(TARGET, `/**
 * Salidas de cada mapa del juego: [x, y, ancho, alto, destino] en casillas. GENERADO por
 * scripts/make-map-warps.mjs a partir de los mapas del juego: no lo edites a mano.
 */
export type MapWarp = readonly [x: number, y: number, w: number, h: number, to: string];

export const MAP_WARPS: Readonly<Record<string, readonly MapWarp[]>> = {
${Object.entries(warps).map(([name, list]) => `  ${JSON.stringify(name)}: [${list.map(w => JSON.stringify(w)).join(', ')}],`).join('\n')}
};
`);
console.log(`${total} salidas de ${Object.keys(warps).length} mapas en src/lib/map-warps.ts`);
