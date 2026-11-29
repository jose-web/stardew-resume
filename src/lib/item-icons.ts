import { ATLAS, ATLAS_SHEETS } from './item-atlas';
import { itemIconKey } from './item-names';
import { asset } from './paths';
import type { SheetSprite } from './save-game';

/**
 * Iconos de objetos dentro de las hojas de iconos (public/assets/atlas/, scripts/make-item-atlas.mjs).
 * Va aparte de item-names.ts para que la tabla solo la descarguen las páginas que pintan iconos.
 */
export interface AtlasIcon {
  /** Estilo del recorte: la hoja de fondo, escalada y desplazada con porcentajes. */
  style: string;
  /** Tamaño del dibujo en píxeles del juego (16×16, 16×32, 20×20...). */
  w: number;
  h: number;
}

/** Recorte de la hoja por su clave (spriteKey() de item-names.ts), o null si no está. */
export function atlasSprite(key: string): SheetSprite | null {
  const entry = ATLAS[key];
  if (!entry) return null;
  const [sheet, x, y, w, h] = entry;
  const { file, w: sheetW, h: sheetH } = ATLAS_SHEETS[sheet];
  return { url: asset('assets/atlas/' + file), x, y, w, h, sheetW, sheetH };
}

/** Estilo CSS que recorta `s` de su hoja y lo escala a la caja (tamaño y posición en porcentajes). */
export function sheetBackground(s: SheetSprite): string {
  const px = s.sheetW === s.w ? 0 : (100 * s.x) / (s.sheetW - s.w);
  const py = s.sheetH === s.h ? 0 : (100 * s.y) / (s.sheetH - s.h);
  return `background:url(${s.url}) ${px}% ${py}% / ${(100 * s.sheetW) / s.w}% ${(100 * s.sheetH) / s.h}% no-repeat`;
}

const cache = new Map<string, AtlasIcon | null>();

/** El icono del objeto por su nombre interno (inglés), o null si no hay. */
export function atlasIcon(name: string): AtlasIcon | null {
  const key = itemIconKey(name);
  if (!cache.has(key)) {
    const sprite = atlasSprite(key);
    cache.set(key, sprite ? { style: sheetBackground(sprite), w: sprite.w, h: sprite.h } : null);
  }
  return cache.get(key)!;
}
