import { atlasSprite } from './item-icons';
import { asset } from './paths';
import type { SheetSprite, VisualEntity } from './save-game';
import { sheetSprite } from './sprite-sheet';
import { TREE_SHEET } from './tree-sheet';

/**
 * Lo que el mapa pinta recortado de una hoja en vez de con un PNG suelto, a partir del spriteType de
 * cada cosa (save-game.ts):
 *   item/<clave>              el icono del objeto en las hojas de iconos (item-atlas.ts)
 *   floor/<whichFloor>        el suelo o camino colocado: es el icono de su objeto
 *   terrain/grass-<fila>-<n>  n matas de hierba en terrain/grass.png (scripts/make-terrain-sprites.mjs)
 *   tree/<árbol>-<fase|estación|fruit>  el árbol en atlas/trees.png (tree-sheet.ts)
 * Lo usan FarmMap, la exportación a imagen y ChestSprite.
 */

/** Malas hierbas, ramas y manchas de artefacto no se dibujan: el fondo del mapa ya lleva su suelo. */
const HIDDEN = new Set(['item/Weeds', 'item/Twig', 'item/Artifact_Spot']);

/** whichFloor → objeto (Flooring.cs: 0 madera, 1 piedra, ... 12 pasarela de piedra). */
const FLOORS = [
  'Wood_Floor', 'Stone_Floor', 'Weathered_Floor', 'Crystal_Floor', 'Straw_Floor', 'Gravel_Path', 'Wood_Path',
  'Crystal_Path', 'Cobblestone_Path', 'Stepping_Stone_Path', 'Brick_Floor', 'Rustic_Plank_Floor', 'Stone_Walkway_Floor',
];

/** Filas de terrain/grass.png: el desplazamiento en TerrainFeatures/grass (ver grassSprite()). */
const GRASS_ROWS = [0, 20, 40, 60, 80, 100, 120, 160, 180, 200, 220];
const GRASS = { url: () => asset('assets/terrain/grass.png'), w: 24, h: 28, cellW: 26, cellH: 30 };

/** El recorte de un spriteType, [] si no se dibuja, o null si va en un PNG suelto (edificios, la tierra arada). */
export function mapSprite(spriteType: string): SheetSprite[] | null {
  if (HIDDEN.has(spriteType)) return [];
  if (spriteType.startsWith('item/')) {
    const sprite = atlasSprite(spriteType.slice('item/'.length));
    return sprite ? [sprite] : [];
  }
  const floor = spriteType.match(/^floor\/(\d+)$/);
  if (floor) {
    const sprite = atlasSprite(FLOORS[Number(floor[1])] ?? '');
    return sprite ? [sprite] : [];
  }
  if (spriteType.startsWith('tree/')) {
    const sprite = sheetSprite(TREE_SHEET, spriteType.slice('tree/'.length));
    return sprite ? [sprite] : [];
  }
  const grass = spriteType.match(/^terrain\/grass-(\d+)-(\d)$/);
  if (grass) {
    const row = GRASS_ROWS.indexOf(Number(grass[1]));
    if (row < 0) return [];
    return [{
      url: GRASS.url(), x: (Number(grass[2]) - 1) * GRASS.cellW + 1, y: row * GRASS.cellH + 1, w: GRASS.w, h: GRASS.h,
      sheetW: 4 * GRASS.cellW, sheetH: GRASS_ROWS.length * GRASS.cellH,
    }];
  }
  return null;
}

/** Las capas con que se pinta una cosa del mapa: las suyas (muebles) o las de su spriteType. */
export function entityLayers(e: VisualEntity): SheetSprite[] | null {
  return e.layers ?? mapSprite(e.spriteType);
}

/** Proporción ancho/alto de la caja de las capas (1 si no hay ninguna). */
export function layersAspect(e: VisualEntity, layers: SheetSprite[]): number {
  return e.aspect ?? (layers[0] ? layers[0].w / layers[0].h : 1);
}
