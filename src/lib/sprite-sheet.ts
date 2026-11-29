import { asset } from './paths';
import type { SheetSprite } from './save-game';

/**
 * Una hoja de sprites de public/assets/atlas/ y dónde está cada uno: clave → [x, y, ancho, alto].
 * Las genera scripts/lib/pack-sheet.mjs (tree-sheet.ts, pet-sheet.ts).
 */
export interface SpriteSheet {
  file: string;
  w: number;
  h: number;
  sprites: Readonly<Record<string, readonly [number, number, number, number]>>;
}

/** El recorte de `key` en la hoja, o null si no está. */
export function sheetSprite(sheet: SpriteSheet, key: string): SheetSprite | null {
  const at = sheet.sprites[key];
  if (!at) return null;
  const [x, y, w, h] = at;
  return { url: asset('assets/atlas/' + sheet.file), x, y, w, h, sheetW: sheet.w, sheetH: sheet.h };
}
